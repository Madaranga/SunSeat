import { Sun, ChevronUp } from "lucide-react";
export default function Bus({ best, row }) {
  return (
    <div className="diagram" aria-label={"Recommended side: " + best}>
      <div className="bus">
        <ChevronUp />
        {["left", "right"].map((s) => (
          <div
            key={s}
            style={{
              color:
                best === "either"
                  ? "#96a6b2"
                  : best === s
                    ? "#14ac75"
                    : "#fb913b",
            }}
          >
            {Array.from({ length: 5 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        ))}
      </div>
      {row && row.side !== "night" && (
        <Sun
          color="#e88400"
          size={30}
          style={{
            position: "absolute",
            transform: "rotate(" + row.angle + "deg) translateY(-102px)",
          }}
        />
      )}
    </div>
  );
}
