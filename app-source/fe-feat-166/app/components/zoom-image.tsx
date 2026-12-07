import React from "react";
import Zoom from "react-medium-image-zoom";
import "react-medium-image-zoom/dist/styles.css";

const ZoomImage = (props: React.ImgHTMLAttributes<HTMLImageElement>) =>
  props.src ? (
    <Zoom>
      <img {...props} />
    </Zoom>
  ) : (
    <div className="text-neutral-40 text-[8px] text-center">No Image</div>
  );

export default ZoomImage;
