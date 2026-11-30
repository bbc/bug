const parseResults = require("./mikrotik-parseresults");

describe("mikrotik-parseresults", () => {
    test("converts fields by type and renames .id", () => {
        const result = parseResults({
            result: {
                ".id": "*1",
                uptime: "1w2d3h4m5s",
                running: "yes",
                mtu: "1500",
                addresses: "a,b",
                empty: "",
                junk: "x",
                rate: "1048576",
            },
            timeFields: ["uptime"],
            booleanFields: ["running"],
            integerFields: ["mtu"],
            arrayFields: ["addresses", "empty"],
            deleteFields: ["junk"],
            bitrateFields: ["rate"],
        });

        expect(result).toMatchObject({
            id: "*1",
            uptime: 7 * 86400 + 2 * 86400 + 3 * 3600 + 4 * 60 + 5,
            running: true,
            mtu: 1500,
            addresses: ["a", "b"],
            empty: [],
            "rate-text": "1 Mb/s",
        });
        expect(result).not.toHaveProperty(".id");
        expect(result).not.toHaveProperty("junk");
        expect(result.timestamp).toBeInstanceOf(Date);
    });
});
