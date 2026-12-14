import { Box } from "@mui/material";

export default function LabelValueRows({ rows, align = [] }) {
    return (
        <Box
            component="table"
            sx={{
                borderCollapse: "collapse",
                font: "inherit",
                "& th, & td": { padding: 0, verticalAlign: "baseline" },
                "& th": { color: "primary.main", fontWeight: 700, whiteSpace: "nowrap", textAlign: "left", pr: 1 },
            }}
        >
            <tbody>
                {rows.map((row) => (
                    <tr key={row.id}>
                        <th scope="row">{row.label}:</th>
                        {row.values.map((value, columnIndex) => (
                            <Box
                                component="td"
                                // biome-ignore lint/suspicious/noArrayIndexKey: columns are identified by their position
                                key={columnIndex}
                                sx={{ textAlign: align[columnIndex] ?? "left" }}
                            >
                                {value}
                            </Box>
                        ))}
                    </tr>
                ))}
            </tbody>
        </Box>
    );
}
