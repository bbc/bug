import BugModuleWrapper from "@core/BugModuleWrapper";
import BugRestrictTo from "@core/BugRestrictTo";
import React from "react";
import { Route, Routes } from "react-router-dom";

const MainPanel = React.lazy(() => import("./panels/MainPanel"));
const MpegEncoderPanel = React.lazy(() => import("./panels/MpegEncoderPanel"));
const MpegDecoderPanel = React.lazy(() => import("./panels/MpegDecoderPanel"));
const ConfigPanel = React.lazy(() => import("./panels/ConfigPanel"));

export default function Module(props) {
    return (
        <BugModuleWrapper {...props}>
            <Routes>
                <Route index element={<MainPanel {...props} />} />
                <Route path="/display/:tab" element={<MainPanel {...props} />} />
                <Route path="/mpegencoder/:serviceId" element={<MpegEncoderPanel {...props} />} />
                <Route path="/mpegdecoder/:serviceId" element={<MpegDecoderPanel {...props} />} />
                <Route
                    path="config"
                    element={
                        // biome-ignore lint/a11y/useValidAriaRole: custom prop
                        <BugRestrictTo role="admin">
                            <ConfigPanel {...props} />
                        </BugRestrictTo>
                    }
                />
            </Routes>
        </BugModuleWrapper>
    );
}
