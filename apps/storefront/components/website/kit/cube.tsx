import { cn } from "@/lib/utils";

/**
 * Concept C's parcel box in real 3D: six CSS faces (no WebGL, no library), with packing tape and a label drawn from the accent tokens. It leans toward a fine
 * pointer (--px, --py on the nearest [data-cx-pointer]) and turns as its section scrolls (--sp); with less motion, or no script, it simply stands at rest.
 */
export function ParcelCube({ className }: { className?: string }) {
  return (
    <div className={cn("cC-cube-stage", className)} aria-hidden="true">
      <div className="cC-cube-tilt">
        <div className="cC-cube">
          <span className="cC-face cC-front">
            <span className="cC-label">
              <span />
              <span />
              <span />
            </span>
          </span>
          <span className="cC-face cC-back" />
          <span className="cC-face cC-right" />
          <span className="cC-face cC-left" />
          <span className="cC-face cC-top" />
          <span className="cC-face cC-bottom" />
        </div>
      </div>
    </div>
  );
}

/** A coin that turns on its own axis: two faces back to back. */
export function SpinningCoin({ className }: { className?: string }) {
  return (
    <div className={cn("cC-coin-stage", className)} aria-hidden="true">
      <div className="cC-coin">
        <span className="cC-coin-face">Rs</span>
        <span className="cC-coin-face cC-coin-back">Rs</span>
      </div>
    </div>
  );
}
