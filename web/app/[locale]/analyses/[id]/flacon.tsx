// Le personnage d'un agent : un flacon à sa teinte, repris de la maquette finale
export function Flacon({
  teinte,
  id,
  chef = false,
}: {
  teinte: string;
  id: string;
  // Le Stratège porte un bouchon doré
  chef?: boolean;
}) {
  const corps =
    'M28 112 Q28 78 62 78 H108 Q142 78 142 112 V176 Q142 208 110 208 H60 Q28 208 28 176Z';
  return (
    <svg className="bigfl" viewBox="0 0 170 220" aria-hidden="true">
      <defs>
        <clipPath id={`flc-${id}`}>
          <path d={corps} />
        </clipPath>
      </defs>
      <g className="bd">
        <ellipse cx="85" cy="214" rx="56" ry="6" fill="rgba(0,0,0,.35)" />
        <rect
          x="62"
          y="14"
          width="46"
          height="26"
          rx="7"
          fill={chef ? '#FFC93C' : '#60656F'}
        />
        <rect
          x="70"
          y="40"
          width="30"
          height="40"
          fill="rgba(212,214,218,.22)"
          stroke="#D8DADD"
          strokeWidth="2"
        />
        <path
          d={corps}
          fill="rgba(212,214,218,.10)"
          stroke="#D8DADD"
          strokeWidth="2.5"
        />
        <g clipPath={`url(#flc-${id})`}>
          <path
            className="wave"
            d="M0 140 Q20 130 40 140 T80 140 T120 140 T160 140 T200 140 T240 140 V220 H0Z"
            fill={`rgb(${teinte})`}
          />
          <path
            d="M0 150 H240"
            stroke="rgba(255,255,255,.35)"
            strokeWidth="3"
          />
          <circle
            className="bub"
            cx="64"
            cy="196"
            r="5"
            fill="rgba(255,255,255,.7)"
          />
          <circle
            className="bub"
            cx="96"
            cy="200"
            r="4"
            fill="rgba(255,255,255,.7)"
          />
          <circle
            className="bub"
            cx="114"
            cy="194"
            r="3.5"
            fill="rgba(255,255,255,.7)"
          />
        </g>
        <ellipse
          className="eye"
          cx="68"
          cy="116"
          rx="5"
          ry="6.5"
          fill="#F4F5F6"
        />
        <ellipse
          className="eye"
          cx="102"
          cy="116"
          rx="5"
          ry="6.5"
          fill="#F4F5F6"
        />
        <path
          d="M74 130 Q85 139 96 130"
          stroke="#F4F5F6"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M40 96 Q36 120 40 150"
          stroke="rgba(255,255,255,.35)"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          className="spark"
          d="M150 60 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"
          fill="#FFC93C"
        />
        <path
          className="spark"
          d="M18 70 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"
          fill="#D9DADC"
        />
        <path
          className="spark"
          d="M150 150 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"
          fill={`rgb(${teinte})`}
        />
      </g>
    </svg>
  );
}
