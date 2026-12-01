const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");
const logger = require("@core/logger")(module);

const children = (element, tagName) =>
    Array.from(element?.childNodes || []).filter((node) => node.nodeType === 1 && node.tagName === tagName);

const updateCallerId = (group, hostname) => {
    const groupId = group.getAttribute("group-id");
    const names = children(group, "name");
    const callerIds = children(group, "callerId");
    if (!groupId || names.length !== 1 || callerIds.length > 1) {
        throw new Error("invalid stream properties");
    }

    const value = `${hostname} - ${names[0].textContent}`;
    if (/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
        throw new Error(`invalid caller ID for stream ${groupId}`);
    }
    if (callerIds[0]?.textContent === value) {
        return false;
    }

    const callerId = callerIds[0] || group.ownerDocument.createElement("callerId");
    callerId.textContent = value;
    if (!callerIds[0]) {
        group.insertBefore(callerId, names[0].nextSibling);
    }
    return true;
};

const getGroups = async (tielineApi, programHandle) => {
    const xml = await tielineApi.get(
        `/api/get_program_properties?prog-handle=${encodeURIComponent(programHandle)}`,
        false,
        { raw: true }
    );
    const properties = new DOMParser({
        onError: (_level, message) => {
            throw new Error(`invalid program properties XML: ${message}`);
        },
    }).parseFromString(xml, "application/xml");
    const result = properties.documentElement?.tagName === "result" ? properties.documentElement : null;
    const programs = children(result, "prog-prop");
    if (programs.length !== 1) {
        throw new Error("program properties not found");
    }
    return children(programs[0], "Group");
};

const setGroup = async (tielineApi, programHandle, groupId, group) => {
    const wrapper = group.ownerDocument.createElement("group-prop");
    wrapper.setAttribute("prog-handle", programHandle);
    wrapper.setAttribute("group-id", groupId);
    wrapper.appendChild(group);
    // XML parsers normalize literal carriage returns, so preserve them as character references.
    const xml = new XMLSerializer().serializeToString(wrapper).replace(/\r/g, "&#13;");
    const response = await tielineApi.post("/api/set_group_properties", xml, { raw: true });

    if (response?.result?.["prog-handle"]?._text !== programHandle) {
        throw new Error("codec did not confirm the stream update");
    }
    logger.debug(`updated stream properties for ${programHandle} / ${groupId}`);
};

module.exports = { children, getGroups, setGroup, updateCallerId };
