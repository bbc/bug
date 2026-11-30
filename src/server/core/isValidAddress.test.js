const isValidAddress = require("./isValidAddress");

describe("isValidAddress", () => {
    test.each(["192.168.1.1", "::1", "switch-01", "device.example.com"])("accepts %s", (address) => {
        expect(isValidAddress(address)).toBe(true);
    });

    test.each([undefined, "", "1.2.3 4", "172.27.2122.", "-bad.example.com"])(
        "rejects %p",
        (address) => {
            expect(isValidAddress(address)).toBe(false);
        }
    );
});
