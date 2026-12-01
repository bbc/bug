"use strict";

const TielineApi = require("@utils/tieline-api");
const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");
const fetchLoadedProgram = require("@utils/fetch-loadedprogram");
const configGet = require("@core/config-get");
const mongoSingle = require("@core/mongo-single");
const logger = require("@core/logger")(module);

module.exports = async (programHandle, groupId, name) => {
    if (
        !programHandle ||
        !groupId ||
        typeof name !== "string" ||
        !name.trim() ||
        /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(name)
    ) {
        throw new Error("invalid stream name or identifiers");
    }

    const config = await configGet();
    if (!config) {
        throw new Error("failed to load config");
    }

    const tielineApi = new TielineApi({
        host: config.address,
        username: config.username,
        password: config.password,
    });

    const loadedProgram = await tielineApi.get("/api/get_loaded_program");
    if (loadedProgram?.result?.["prog-handle"]?._text !== programHandle) {
        throw new Error("the selected program is no longer loaded");
    }

    const propertiesXml = await tielineApi.get(
        `/api/get_program_properties?prog-handle=${encodeURIComponent(programHandle)}`,
        false,
        { raw: true }
    );
    const properties = new DOMParser({
        onError: (_level, message) => {
            throw new Error(`invalid program properties XML: ${message}`);
        },
    }).parseFromString(propertiesXml, "application/xml");
    const children = (element, tagName) =>
        Array.from(element?.childNodes || []).filter((node) => node.nodeType === 1 && node.tagName === tagName);
    const result = properties.documentElement?.tagName === "result" ? properties.documentElement : null;
    const programs = children(result, "prog-prop");
    const groups = children(programs.length === 1 ? programs[0] : null, "Group").filter(
        (element) => element.getAttribute("group-id") === groupId
    );
    if (groups.length !== 1) {
        throw new Error("stream not found in program properties");
    }

    const group = groups[0];
    const names = children(group, "name");
    if (names.length !== 1) {
        throw new Error("stream name not found in program properties");
    }
    names[0].textContent = name;

    const wrapper = properties.createElement("group-prop");
    wrapper.setAttribute("prog-handle", programHandle);
    wrapper.setAttribute("group-id", groupId);
    wrapper.appendChild(group);
    // XML parsers normalize literal carriage returns, so preserve them as character references.
    const xml = new XMLSerializer().serializeToString(wrapper).replace(/\r/g, "&#13;");
    const response = await tielineApi.post("/api/set_group_properties", xml, { raw: true });

    if (response?.result?.["prog-handle"]?._text !== programHandle) {
        throw new Error("codec did not confirm the stream name update");
    }

    logger.info(`updated stream name for ${programHandle} / ${groupId}`);

    try {
        await fetchLoadedProgram({ tielineApi, mongoSingle });
        return { refreshed: true };
    } catch (error) {
        logger.warning(`stream name saved, but failed to refresh the loaded program: ${error.message}`);
        return { refreshed: false };
    }
};
