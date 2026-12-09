const discovery = JSON.parse(process.env.APPEAR_X_TEST_DISCOVERY);
const failures = Object.entries(discovery.errors);

if (failures.length === 0) {
    test("discovers device test capabilities", () => {
        expect(discovery.errors).toEqual({});
    });
} else {
    for (const [name, message] of failures) {
        test(`discovers ${name}`, () => {
            throw new Error(message);
        });
    }
}
