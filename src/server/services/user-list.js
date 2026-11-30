"use strict";

const logger = require("@core/logger")(module);
const userModel = require("@models/user");
const sortHandlers = require("@core/sort-handlers");

module.exports = async (sortField = null, sortDirection = "asc", filters = {}) => {
    try {
        let users = await userModel.list();

        for (const [field, value] of Object.entries(filters ?? {})) {
            const search = String(value).toLowerCase();
            users = users.filter((user) => String(user[field] ?? "").toLowerCase().includes(search));
        }

        const sortHandlerList = {
            username: sortHandlers.string,
            name: sortHandlers.string,
            email: sortHandlers.string,
        };

        // sort
        if (sortField && sortHandlerList[sortField]) {
            if (sortDirection === "asc") {
                users.sort((a, b) => sortHandlerList[sortField](a, b, sortField));
            } else {
                users.sort((a, b) => sortHandlerList[sortField](b, a, sortField));
            }
        }

        return users.map((user) => {
            const result = { ...user };
            delete result.password;
            return result;
        });
    } catch (error) {
        logger.error(`${error.stack}`);
        throw new Error(`Failed to retrieve users`);
    }
};
