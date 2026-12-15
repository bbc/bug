module.exports = {
    dishIsHeating: {
        title: "Heating",
        key: "dishIsHeating",
        message: "Dish is heating, cold weather",
        type: "info",
    },
    dishThermalThrottle: {
        title: "Thermal Throttle",
        key: "dishThermalThrottle",
        message: "Dish is thermal throttling",
        type: "warning",
    },
    dishThermalShutdown: {
        title: "Thermal Shutdown",
        key: "dishThermalShutdown",
        message: "Dish has undergone thermal shutdown",
        type: "error",
    },
    powerSupplyThermalThrottle: {
        title: "Thermal Throttle",
        key: "powerSupplyThermalThrottle",
        message: "Power supply overheating, thermal throttling",
        type: "warning",
    },
    motorsStuck: {
        title: "Motor Error",
        key: "motorsStuck",
        message: "Dish motors are stuck",
        type: "critical",
    },
    mastNotNearVertical: {
        title: "Not Aligned",
        key: "mastNotNearVertical",
        message: "Dish is on an unacceptable incline, check if mast is vertical",
        type: "critical",
    },
    slowEthernetSpeeds: {
        title: "Slow Ethernet",
        key: "slowEthernetSpeeds",
        message: "Ethernet link speed is low, check cables",
        type: "warning",
    },
    softwareInstallPending: {
        title: "Software Upgrade",
        key: "softwareInstallPending",
        message: "Software update pending",
        type: "info",
    },
    movingTooFastForPolicy: {
        title: "Moving too Fast",
        key: "movingTooFastForPolicy",
        message: "Dish moving too fast for policy",
        type: "warning",
    },
    obstructed: {
        title: "Dish obstructed",
        key: "obstructed",
        message: "Dish obstructed, check surroundings",
        type: "warning",
    },
};
