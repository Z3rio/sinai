import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { waysWithPictures } from "../api";
import { useAppearance } from "../appearance";
import { useCompact } from "../compact";
import { drawLookBack, type Looked, readyLookBack } from "../lookBackPicture";
import { recall, remember } from "../remember";
import { periodName } from "../stats";
import {
  drawPicture,
  PICTURE,
  PICTURE_LOOKS,
  type Pictured,
  type PictureLook,
  pictureName,
  readyPicture,
} from "../versePicture";
import { Sheet } from "./Dock";
import { Modal } from "./Modal";
import { Segments } from "./Segments";
import { useTouch } from "./SelectionBar";

/** What is made a picture of: verses, or a month or a year of reading looked back at. */
type Subject = Pictured | Looked;

/** What a picture is called: in its window, to a screen reader and as a file. */
const nameOf = (subject: Subject) =>
  "back" in subject ? `Reading in ${periodName(subject.back.period)}` : subject.reference;

interface PictureState {
  /** What is being made a picture of; null while nothing is. */
  pictured: Subject | null;
  show: (pictured: Subject) => void;
  close: () => void;
}

export const usePicture = create<PictureState>()((set) => ({
  pictured: null,
  show: (pictured) => set({ pictured }),
  close: () => set({ pictured: null }),
}));

const LABEL = "Picture";

/** A picture to look at and keep or send on: a window on a computer, a sheet on a phone. */
export function VersePicture() {
  const { pictured, close } = usePicture();
  const compact = useCompact();
  if (pictured === null) return null;
  return compact ? (
    <Sheet label={LABEL} onClose={close}>
      <div className="sheet-head">
        <h2 className="sheet-title">Picture</h2>
        <button type="button" className="sheet-done" onClick={close}>
          Done
        </button>
      </div>
      <PictureMaker pictured={pictured} />
    </Sheet>
  ) : (
    <Modal label={LABEL} className="picture-window" onClose={close}>
      <h2 className="picture-title">{nameOf(pictured)} as a picture</h2>
      <PictureMaker pictured={pictured} />
    </Modal>
  );
}

function PictureMaker({ pictured }: { pictured: Subject }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const touch = useTouch();
  const grain = useAppearance((state) => state.grain) === "on";
  const [look, setLook] = useState<PictureLook>(
    () => PICTURE_LOOKS.find(({ value }) => value === recall("picture"))?.value ?? "paper",
  );
  /** The picture as a file, once drawn. Made at once: sharing must follow the press directly. */
  const [file, setFile] = useState<File | null>(null);
  const [said, setSaid] = useState("");

  useEffect(() => {
    let live = true;
    setFile(null);
    setSaid("");
    const ready =
      "back" in pictured
        ? readyLookBack().then(
            () => (context: CanvasRenderingContext2D) =>
              drawLookBack(context, pictured, look, grain),
          )
        : readyPicture(pictured, look).then(
            (made) => (context: CanvasRenderingContext2D) =>
              drawPicture(context, pictured, look, made, grain),
          );
    void ready.then((draw) => {
      const context = canvas.current?.getContext("2d");
      if (!live || context == null) return;
      if (!draw(context)) {
        setSaid("These verses are too long for one picture. Choose fewer.");
        return;
      }
      context.canvas.toBlob((blob) => {
        if (!live || blob === null) return;
        setFile(new File([blob], pictureName(nameOf(pictured)), { type: "image/png" }));
      }, "image/png");
    });
    return () => {
      live = false;
    };
  }, [pictured, look, grain]);

  return (
    <div className="picture">
      <canvas
        ref={canvas}
        width={PICTURE.width}
        height={PICTURE.height}
        className="picture-canvas"
        role="img"
        aria-label={`${nameOf(pictured)} on ${look === "ink" ? "coloured" : look === "night" ? "dark" : "light"} paper`}
      />
      <fieldset>
        <legend className="sr-only">Look</legend>
        <Segments
          options={PICTURE_LOOKS}
          value={look}
          onChange={(chosen) => {
            setLook(chosen);
            remember("picture", chosen);
          }}
        />
      </fieldset>
      <div className="picture-ways">
        {waysWithPictures(touch).map(({ label, done, run }, index) => (
          <button
            key={label}
            type="button"
            className={index === 0 ? "sync-primary" : "setting-button"}
            disabled={file === null}
            onClick={() => {
              if (file === null) return;
              setSaid("");
              run(file).then(
                (finished) => finished && setSaid(done),
                () => setSaid(`${label} did not work here.`),
              );
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="picture-said" role="status">
        {said}
      </p>
    </div>
  );
}
