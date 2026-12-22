import BugDetailsTable from "@core/BugDetailsTable";
import { Controls, Description, Story, Subtitle, Title } from "@storybook/blocks";

export default {
    title: "BUG Core/Layout/BugDetailsTable",
    component: BugDetailsTable,
    parameters: {
        docs: {
            page: () => (
                <>
                    <Title />
                    <Subtitle />
                    <Description />
                    <Story />
                    <Controls />
                </>
            ),
            description: {
                component: `A simple table for displaying name/value-style content. <br />
                This is the underlying component used by **BugDetailsCard**.`,
            },
        },
        controls: { sort: "requiredFirst" },
    },

    args: {
        gridLines: true,
        width: "10rem",
        items: [
            { name: "Label", value: "Program 1" },
            { name: "Selected Service", value: "Primary Encoder" },
            { type: "divider" },
            { name: "Destination a", value: "239.1.1.1" },
            { name: "Port a", value: "1234" },
            { type: "divider" },
            { name: "Destination b", value: "239.1.1.2" },
            { name: "Port b", value: "1234" },
        ],
        sx: {},
    },

    argTypes: {
        items: {
            description:
                "An array of rows with name and value properties. Use { type: 'divider' } for a full-width horizontal divider.",
            table: {
                type: { summary: "array" },
                defaultValue: { summary: "[]" },
            },
        },
        gridLines: {
            description: "Whether to show grid lines between each row.",
            table: {
                type: { summary: "boolean" },
                defaultValue: { summary: "true" },
            },
        },
        width: {
            description: "The width of the table - can be any valid CSS unit.",
            table: {
                type: { summary: "string" },
                defaultValue: { summary: "10rem" },
            },
        },
        sx: {
            description: "MUI style overrides.",
            table: {
                type: { summary: "object" },
                defaultValue: { summary: "{}" },
            },
        },
    },
};

export const Default = {
    render: (args) => (
        <div style={{ padding: "20px" }}>
            <div style={{ backgroundColor: "#262626", maxWidth: "600px" }}>
                <BugDetailsTable {...args} />
            </div>
        </div>
    ),
};
