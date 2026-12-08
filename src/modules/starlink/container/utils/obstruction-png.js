const { PNG } = require("pngjs");

module.exports = async (data, width = 123, height = 123) => {
    const png = new PNG({
        width,
        height,
        colorType: 6, // RGBA
    });

    for (let i = 0; i < data.length; i++) {
        const value = Math.max(0, Math.min(255, data[i]));
        const j = i * 4;

        switch (value) {
            case 1:
                png.data[j] = 51;
                png.data[j + 1] = 122;
                png.data[j + 2] = 182;
                png.data[j + 3] = 0;
                break;
            case 0:
                png.data[j] = 0;
                png.data[j + 1] = 0;
                png.data[j + 2] = 0;
                png.data[j + 3] = 0;
                break;
            default:
                png.data[j] = 255;
                png.data[j + 1] = 0;
                png.data[j + 2] = 0;
                png.data[j + 3] = 0;
                break;
        }
    }

    return await PNG.sync.write(png).toString("base64");
};
