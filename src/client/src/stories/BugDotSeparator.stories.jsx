import BugDotSeparator from "@core/BugDotSeparator";
import { Controls, Description, Story, Subtitle, Title } from "@storybook/blocks";

export default {
    title: "BUG Core/Controls/BugDotSeparator",
    component: BugDotSeparator,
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
                component: "An inline decorative bullet in the theme's secondary text colour. Adds no spacing; use sx or the parent layout for spacing. Hidden from screen readers.",
            },
        },
    },
    args: { sx: {} },
    argTypes: {
        sx: {
            description: "MUI style overrides.",
            table: { type: { summary: "object" }, defaultValue: { summary: "{}" } },
        },
    },
};

export const Default = {};

export const BetweenItems = {
    render: (args) => (
        <span>
            Video
            <BugDotSeparator {...args} />
            Audio
        </span>
    ),
    args: { sx: { mx: 1 } },
};
