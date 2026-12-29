export default function Desk() {
  return (
    <>
      <div id="desk">
        <div id="dim"></div>
        <div id="hint" className="hit"></div>
        <div id="book" className="hit" tabIndex="0" role="button" aria-label="Open the diary">
          <div id="lift"></div>
        </div>
        <div id="stamp" className="stamp"></div>
        <div id="flat">
          <div id="base">
            <div id="slotR" className="pslot right"></div>
          </div>
          <div id="tailPlain"></div>
          <div id="tailOpen"></div>
          <div
            id="tailHit"
            tabIndex={0}
            role="button"
            aria-label="Turn to the latest page"
            title="latest page"
          ></div>
          <div id="ribR"></div>
          <div id="tailShut"></div>
          <div id="leaf">
            <div id="front">
              <div id="stampFlat" className="stamp"></div>
            </div>
            <div id="back">
              <div id="slotL" className="pslot left"></div>
            </div>
          </div>
          <div id="pre"></div>
          <div id="turn">
            <div id="tCur">
              <div id="tCurPaper" className="paper"></div>
            </div>
            <div id="tRib">
              <div id="tRibG"></div>
            </div>
            <div id="tCast">
              <div id="tCastG"></div>
            </div>
            <div id="tDrop">
              <div id="tFlap">
                <div id="tFlapPaper" className="paper"></div>
              </div>
            </div>
            <div id="tCurl">
              <div id="tCurlG"></div>
            </div>
          </div>
          <div id="look" hidden></div>
        </div>
      </div>
      <div id="fx"></div>
    </>
  );
}
