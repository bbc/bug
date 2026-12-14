import { useState } from "react";
import { sankey, sankeyJustify, sankeyLinkHorizontal } from "d3-sankey";
import { useWindowSize } from "@utils/WindowSize";
import SankeyTooltip from "./SankeyTooltip";
import formatData from "./../utils/formatData";

export default ({ height = 500, data }) => {
    const [tooltip, setTooltip] = useState(null);
    const windowSize = useWindowSize();
    const marginY = 0;
    const marginX = 150;
    const offset = 300;

    if (data && Array.isArray(data.nodes) && data.nodes.length > 0) {
        const sankeyGenerator = sankey()
            .nodeWidth(26)
            .nodePadding(10)
            .extent([
                [marginX, marginY],
                [windowSize.width - marginX - offset, height - marginY],
            ])
            .nodeId((node) => node.name)
            .nodeAlign(sankeyJustify);

        const { nodes, links } = sankeyGenerator(data);

        console.log(links);

        return (
            <div>
                <svg width={windowSize.width - offset} height={height}>
                    <defs>
                        <clipPath id="label-clip">
                            <rect x="0" y="0" width={windowSize.width} height={height} />
                        </clipPath>
                    </defs>

                    {links.map((link, i) => (
                        <path
                            key={i}
                            d={sankeyLinkHorizontal()(link)}
                            stroke="#2e6da4"
                            fill="none"
                            strokeOpacity={0.25}
                            strokeWidth={Math.max(1, link.width)}
                            onMouseEnter={(e) => {
                                setTooltip({
                                    x: e.nativeEvent.offsetX,
                                    y: e.nativeEvent.offsetY,
                                    title: `${link.source.label} to ${link.target.label}`,
                                    upload: link.value,
                                    download: link.value,
                                    address: link.address,
                                    description: link.description,
                                });
                            }}
                            onMouseMove={(e) => {
                                setTooltip((prev) => ({
                                    ...prev,
                                    x: e.nativeEvent.offsetX,
                                    y: e.nativeEvent.offsetY,
                                }));
                            }}
                            onMouseLeave={() => setTooltip(null)}
                        >
                            <title>{link.label || link.name}</title>
                        </path>
                    ))}

                    {nodes.map((node) => (
                        <g
                            key={node.index}
                            onMouseEnter={(e) => {
                                setTooltip({
                                    x: e.nativeEvent.offsetX,
                                    y: e.nativeEvent.offsetY,
                                    title: node.label || node.name,
                                    upload: node.value,
                                    download: node.value,
                                    address: node.address,
                                    description: node.description,
                                });
                            }}
                            onMouseMove={(e) => {
                                setTooltip((prev) => ({
                                    ...prev,
                                    x: e.nativeEvent.offsetX,
                                    y: e.nativeEvent.offsetY,
                                }));
                            }}
                            onMouseLeave={() => setTooltip(null)}
                        >
                            <rect
                                key={node.index}
                                x={node.x0}
                                y={node.y0}
                                width={node.x1 - node.x0}
                                height={Math.max(1, node.y1 - node.y0)}
                                fill="#204260"
                            >
                                <title>
                                    {node.label || node.name}
                                    {"\n"}Value: {node.value}
                                </title>
                            </rect>
                        </g>
                    ))}

                    <g clipPath="url(#label-clip)">
                        {nodes.map((node) => (
                            <text
                                key={node.index}
                                x={node.x0}
                                y={(node.y1 + node.y0) / 2}
                                dy="0.35rem"
                                textAnchor={node.column === 0 ? "end" : "start"}
                                fontSize={12}
                            >
                                <tspan
                                    key={`${node.index}-address`}
                                    x={node.column === 0 ? node.x0 - 10 : node.x0 + 35}
                                    dy={0}
                                >
                                    {node.label}
                                </tspan>

                                <tspan
                                    key={`${node.index}-data`}
                                    x={node.column === 0 ? node.x0 - 10 : node.x0 + 35}
                                    dy={15}
                                >
                                    {`${formatData(node.value)}`}
                                </tspan>
                            </text>
                        ))}
                    </g>
                </svg>

                <SankeyTooltip tooltip={tooltip} />
            </div>
        );
    }

    return null;
};
