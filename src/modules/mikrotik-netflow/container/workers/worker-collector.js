"use strict";

const { parentPort, workerData } = require("worker_threads");
const delay = require("delay");
const register = require("module-alias/register");
const mongoDb = require("@core/mongo-db");
const mongoCollection = require("@core/mongo-collection");
const logger = require("@core/logger")(module);
const Collector = require("node-netflowv9");
const getTcpFlags = require("@utils/netflow-tcp-flags");
const getService = require("@utils/netflow-service");
const getDirection = require("@utils/netflow-direction");
const ipLookup = require("@utils/ip-lookup");

parentPort.postMessage({
  restartDelay: 20000,
  restartOn: ["interval", "internalNetworks"],
});

const getFlowTime = (header, switched) => {
  if (switched == null || header.uptime == null || header.seconds == null) {
    return null;
  }
  // NetFlow switched timestamps are milliseconds since router uptime.
  const elapsed = (header.uptime - switched) >>> 0;

  return new Date(header.seconds * 1000 - elapsed);
};

const main = async () => {
  try {
    await mongoDb.connect(workerData.id);
    const geoIpCollection = await mongoCollection("geoip");
    const accountingCollection = await mongoCollection("accounting");
    await accountingCollection.deleteMany({});
    await accountingCollection.createIndexes([
      { key: { srcIp: 1, startTime: -1 } },
      { key: { dstIp: 1, startTime: -1 } },
      { key: { service: 1, startTime: -1 } },
      { key: { direction: 1, startTime: -1 } },
      { key: { startTime: -1 } },
    ]);

    const cacheIpAddress = async (ipAddress) => {
      if (!(await geoIpCollection.findOne({ _id: ipAddress }))) {
        const geoip = await ipLookup(ipAddress);
        await geoIpCollection.updateOne(
          { _id: ipAddress },
          {
            $set: {
              ...geoip,
              timestamp: new Date(),
            },
          },
          { upsert: true },
        );
      }
    };

    logger.info("Netflow v9 collector listening internally 0.0.0.0:2055/udp");
    const collector = await Collector({
      port: 2055,
      host: "0.0.0.0",
      socketType: "udp4",
    });

    collector.on("data", async (data) => {
      const now = new Date();

      if (!data.flows || !Array.isArray(data.flows)) {
        return;
      }
      const documents = await Promise.all(
        data.flows.map(async (flow) => {
          const direction = getDirection(flow, workerData?.internalNetworks);
          const srcIp =
            flow.ipv4_src_addr ||
            flow.ipv6_src_addr ||
            flow.postNATSourceIPv4Address;
          const dstIp =
            flow.postNATDestinationIPv4Address ||
            flow.ipv4_dst_addr ||
            flow.ipv6_dst_addr;

          if (direction === "upload") {
            await cacheIpAddress(dstIp);
          }

          if (direction === "download") {
            await cacheIpAddress(srcIp);
          }

          return {
            router: data.rinfo.address,
            srcIp:
              flow.ipv4_src_addr ||
              flow.ipv6_src_addr ||
              flow.postNATSourceIPv4Address,
            dstIp:
              flow.postNATDestinationIPv4Address ||
              flow.ipv4_dst_addr ||
              flow.ipv6_dst_addr,
            srcPort: flow.l4_src_port,
            dstPort: flow.l4_dst_port,
            service: getService(flow),
            packets: Number(flow.in_pkts || 0),
            bytes: Number(flow.in_bytes || 0),
            inputInterface: flow.input_snmp,
            outputInterface: flow.output_snmp,
            tcpFlags: getTcpFlags(flow.tcp_flags),
            startTime: getFlowTime(data.header, flow.first_switched),
            endTime: getFlowTime(data.header, flow.last_switched),
            direction,
            timestamp: now,
          };
        }),
      );

      try {
        if (documents.length) {
          logger.debug(
            `Adding ${documents.length} records to accounting collection`,
          );
          await accountingCollection.insertMany(documents, {
            ordered: false,
          });
        }
      } catch (error) {
        logger.error("MongoDB error:", error);
      }
    });

    while (true) {
      await delay(60 * 1000);
    }
  } catch (err) {
    logger.error("fatal error");
    logger.error(err.stack || err.message || err);
    process.exit();
  }
};

main().catch((err) => {
  logger.error("startup failure");
  logger.error(err.stack || err.message || err);
  process.exit(1);
});
