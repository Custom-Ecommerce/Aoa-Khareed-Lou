import { cn } from "@/lib/utils";

/**
 * The parcel box in real 3D (the hero object of Dusk and of Playful 3D): six CSS faces (no WebGL, no library), with packing tape and a label drawn from the accent tokens. It leans toward a fine
 * pointer (--px, --py on the nearest [data-cx-pointer]) and turns as its section scrolls (--sp); with less motion, or no script, it simply stands at rest.
 */
export function ParcelCube({ className }: { className?: string }) {
  return (
    <div className={cn("cx-cube-stage", className)} aria-hidden="true">
      <div className="cx-cube-tilt">
        <div className="cx-cube">
          <span className="cx-face cx-front">
            <span className="cx-label">
              <span />
              <span />
              <span />
            </span>
          </span>
          <span className="cx-face cx-back" />
          <span className="cx-face cx-right" />
          <span className="cx-face cx-left" />
          <span className="cx-face cx-top" />
          <span className="cx-face cx-bottom" />
        </div>
      </div>
    </div>
  );
}

/** A coin that turns on its own axis: two faces back to back. */
export function SpinningCoin({ className }: { className?: string }) {
  return (
    <div className={cn("cx-coin-stage", className)} aria-hidden="true">
      <div className="cx-coin">
        <span className="cx-coin-face">Rs</span>
        <span className="cx-coin-face cx-coin-back">Rs</span>
      </div>
    </div>
  );
}
