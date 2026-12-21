import { Divider, Table, TableBody, TableCell, TableContainer, TableRow } from "@mui/material";

export default function BugDetailsTable({ items, width = "15rem", gridLines = true, sx = {} }) {
    return (
        <TableContainer sx={{ ...sx }}>
            <Table
                aria-label="BUG details table"
                sx={{
                    "& .MuiTableCell-root": {
                        borderBottomWidth: "0px",
                    },
                    "& .MuiTableRow-root:not(.bug-details-divider-row):not(:last-child) .MuiTableCell-root": {
                        borderBottomWidth: gridLines ? "1px" : "0px",
                        borderBottomStyle: gridLines ? "solid" : "none",
                        borderBottomColor: "border.light",
                    },
                }}
            >
                <TableBody>
                    {items.map((row, index) => {
                        if (!row) {
                            return null;
                        }

                        if (row.type === "divider") {
                            return (
                                <TableRow key={index} className="bug-details-divider-row">
                                    <TableCell colSpan={2} sx={{ padding: 1, border: 0 }}>
                                        <Divider />
                                    </TableCell>
                                </TableRow>
                            );
                        }

                        return (
                            <TableRow key={index}>
                                <TableCell
                                    sx={{
                                        width: width,
                                        position: "relative",
                                        "@media (max-width:512px)": {
                                            width: "10rem",
                                        },
                                        textTransform: "uppercase",
                                        color: "text.secondary",
                                    }}
                                >
                                    {row.name}
                                </TableCell>

                                <TableCell
                                    sx={{
                                        position: "relative",
                                    }}
                                >
                                    {row.value}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
