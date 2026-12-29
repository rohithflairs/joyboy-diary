export default function WriteSlip() {
  return (
    <>
      <div id="write" className="hit" hidden>
        <div id="wCard">
          <div id="wTitle">What went well?</div>
          <img id="wPic" alt="" hidden />
          <textarea id="wField" rows="3" maxLength="280" aria-label="What went well?"></textarea>
          <div id="wActions">
            <button id="wAttach" type="button">
              add a picture
            </button>
            <button id="wSave" type="button">
              keep it
            </button>
          </div>
          <div id="wHelp">Enter to keep &middot; Esc to discard &middot; paste a picture</div>
        </div>
      </div>
    </>
  );
}
