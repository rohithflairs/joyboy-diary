export default function Zoom() {
  return (
    <>
      <div id="zoom" role="dialog" aria-modal="true" aria-label="Edit entry" className="hit" hidden>
        <div id="zDim"></div>
        <div id="zCard">
          <img id="zImg" alt="" draggable="false" />
        </div>
        <div id="zNote">
          <textarea
            id="zField"
            rows="2"
            maxLength="100000"
            placeholder="add a note"
            aria-label="Note"
          ></textarea>
          <div id="zBar">
            <input id="zDate" type="date" aria-label="Day of this entry" />
            <span id="zCount"></span>
            <button id="zSave" type="button">
              Save
            </button>
            <button id="zDel" type="button">
              tear it out
            </button>
            <span id="zSure" hidden>
              Remove entry?{" "}
              <button id="zYes" type="button">
                yes
              </button>{" "}
              <button id="zNo" type="button">
                no
              </button>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
