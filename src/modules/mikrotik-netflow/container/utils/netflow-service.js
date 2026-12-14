"use strict";

const serviceMap = {
    TCP: {
        20: "FTP",
        21: "FTP",
        22: "SSH",
        23: "Telnet",
        25: "SMTP",
        53: "DNS",
        80: "HTTP",
        110: "POP3",
        143: "IMAP",
        443: "HTTPS",
        445: "SMB",
        554: "RTSP",
        587: "SMTP",
        993: "IMAPS",
        995: "POP3S",
        1194: "OpenVPN",
        1701: "L2TP",
        1723: "PPTP",
        1935: "RTMP",
        25565: "Minecraft",
        3389: "RDP",
        5900: "VNC",
        8080: "HTTP",
        8443: "HTTPS",
        32400: "Plex",
    },

    UDP: {
        53: "DNS",
        67: "DHCP",
        68: "DHCP",
        123: "NTP",
        161: "SNMP",
        1900: "SSDP",
        443: "QUIC",
        500: "IPsec / IKE",
        1194: "OpenVPN",
        1701: "L2TP",
        4500: "IPsec NAT-T",
        51820: "WireGuard",
        9993: "ZeroTier",
        19132: "Minecraft Bedrock",
        5353: "mDNS",
    },
};

module.exports = (flow) => {
    const protocolMap = {
        1: "ICMP",
        6: "TCP",
        17: "UDP",
        47: "GRE",
        50: "ESP",
        58: "ICMPv6",
    };

    const protocol = protocolMap[flow.protocol] || flow.protocol;
    const ports = [Number(flow.l4_src_port), Number(flow.l4_dst_port)];

    for (const port of ports) {
        const service = serviceMap[protocol]?.[port];
        if (service) return service;
    }

    return protocol;
};
