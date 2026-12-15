const { Dishy } = require("@gibme/starlink/dishy");

module.exports = class Starlink {
    constructor(host = "192.168.100.1", port = 9200) {
        console.log(Dishy);
        this.dishy = new Dishy({
            host: host,
            port: port,
            timeout: 5000,
            tls: false,
        });
    }

    async getDiagnostics() {
        return await this.dishy.fetch_diagnostics();
    }

    async getStatus() {
        return await this.dishy.fetch_status();
    }

    async getLocation() {
        return await this.dishy.fetch_location();
    }

    async getHistory() {
        return await this.dishy.fetch_history();
    }

    async getObstructions() {
        return await this.dishy.fetch_obstruction_map();
    }

    async reboot() {
        return await this.dishy.reboot();
    }

    async stow() {
        return await this.dishy.stow();
    }

    async unstow() {
        return await this.dishy.unstow();
    }
};
