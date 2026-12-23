// The author, drawn by hand from their own photograph and moved like a paper
// puppet: every part is a flat shape, the arms bend at the shoulder and the
// elbow, and the mouth, the brows and the blink follow the words. One drawing
// serves the editor, the preview and the finished film.
import { useId, type CSSProperties, type ReactNode } from "react";
import { armsAt, ME, type Acting, type Arm, type Hand, type Host, type Pt } from "../host";

type Tone = (hex: string) => string;
const HAIR = "#241B17", LOCK = "#4F3C31", BEARD = "#5E3A29", WARM = "#855034", SKIN = "#E2AA87", SHADE = "#C68A68", DEEP = "#9C5F43", INK = "#1C1512", FRAME = "#15171D", WHITE = "#FFFDF8", MAW = "#5B1D1B", TONGUE = "#E0665E", LIP = "#CC7C6E";

// ---- The head, traced at the size of the photograph and then made small.
const FACE = "M372 1010 C362 1110 366 1230 384 1335 C404 1452 508 1544 640 1548 C774 1544 876 1452 894 1335 C910 1230 914 1110 906 1010 C894 860 790 806 640 806 C484 806 386 860 372 1010 Z";
const EARS = ["M390 1124 C350 1098 324 1132 332 1190 C338 1248 360 1288 394 1280 Z", "M892 1130 C920 1106 942 1138 934 1192 C930 1244 914 1282 890 1276 Z"];
const BEARDED = "M377 1150 C370 1236 376 1312 390 1372 C414 1482 512 1554 640 1557 C768 1554 866 1482 890 1372 C906 1312 910 1236 905 1150 C897 1176 893 1206 888 1240 C882 1288 868 1322 840 1346 C822 1362 806 1376 786 1392 C764 1410 736 1418 712 1414 C704 1402 670 1402 662 1414 C630 1420 588 1412 560 1396 C536 1382 516 1366 490 1352 C444 1326 418 1290 404 1240 C396 1206 388 1176 377 1150 Z";
const TASH = "M538 1322 C548 1294 576 1270 612 1261 C642 1254 668 1257 688 1270 C706 1257 736 1252 766 1260 C798 1269 816 1288 824 1312 C802 1304 776 1301 750 1303 C726 1305 706 1309 688 1315 C666 1309 640 1307 612 1309 C586 1311 560 1316 538 1322 Z";
const WAVES = "M392 1184 C378 1150 368 1104 366 1056 C360 1004 364 956 382 918 C376 884 398 850 430 846 C426 812 456 786 490 794 C500 756 548 736 586 754 C610 722 668 718 698 744 C730 722 782 734 800 768 C838 764 870 794 868 832 C900 850 916 890 908 930 C924 968 924 1010 917 1054 C916 1104 908 1150 896 1184 C893 1140 893 1092 890 1056 C888 1022 882 996 870 970 C858 976 846 976 838 970 C842 954 838 938 828 926 C812 942 790 950 768 948 C774 932 770 918 758 906 C734 926 704 930 676 922 C684 910 684 900 676 890 C646 908 610 910 578 898 C586 890 588 882 584 874 C552 884 516 902 490 930 C464 960 446 1002 436 1040 C422 1070 406 1120 392 1184 Z";
const STRANDS = "M432 880 C410 896 402 922 406 946 M486 830 C460 848 444 876 442 906 M556 790 C522 800 498 826 494 858 M616 772 C586 786 566 814 566 846 M596 846 C620 834 644 836 660 850 M692 780 C664 794 648 820 652 850 M770 796 C742 804 722 828 722 858 M700 880 C726 868 752 872 768 886 M826 838 C802 846 790 866 792 890 M866 888 C854 904 854 926 862 942 M884 956 C880 976 882 996 888 1014";

function Head({ acting, hat, line, q }: { acting: Acting; hat: Host["hat"]; line: string; q: Tone }) {
  const being = (p: string) => (acting.to === p ? acting.u : acting.from === p ? 1 - acting.u : 0), wow = being("wow"), aside = Math.max(being("point"), being("explain")), think = being("think"), happy = Math.max(being("thumb"), 0.3 * being("rest")), brow = -30 * wow - 10 * being("explain") - 6 * acting.mouth, bare = hat === "none";
  const ex = 9 * aside + 9 * think, ey = -10 * think, tall = 27 + 12 * wow - 5 * happy;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {EARS.map((d) => <path key={d} d={d} fill={q(SKIN)} stroke={line} strokeWidth={16} />)}
      <path d="M376 1154 C354 1148 348 1178 356 1204 C360 1224 366 1236 376 1242" fill="none" stroke={q(SHADE)} strokeWidth={11} />
      <path d={FACE} fill={q(SKIN)} stroke={line} strokeWidth={17} />
      <path d="M868 950 C880 1080 880 1220 850 1330 C884 1310 900 1200 898 1040 Z" fill={q(SHADE)} opacity={0.4} />
      <path d="M440 1010 C470 960 520 936 584 920 L690 930 L764 950 L870 970 L880 1010 C850 984 800 990 770 1000 C720 984 640 972 590 962 C530 966 480 984 440 1010 Z" fill={q(SHADE)} opacity={bare ? 0.4 : 0} />
      <ellipse cx={462} cy={1248} rx={42} ry={25} fill={q("#E07F66")} opacity={0.28} /><ellipse cx={838} cy={1242} rx={34} ry={24} fill={q("#E07F66")} opacity={0.28} />
      {/* a short beard along the jaw, darker at the sides and red-brown on the chin */}
      <path d={BEARDED} fill={q(BEARD)} />
      <path d="M470 1440 C520 1504 580 1528 640 1530 C708 1528 770 1500 816 1436 C776 1446 744 1450 712 1440 C690 1428 676 1430 660 1442 C600 1456 530 1454 470 1440 Z" fill={q(WARM)} opacity={0.6} />
      <path d="M404 1262 q8 14 18 24 M414 1330 q14 26 30 44 M466 1366 q12 22 28 38 M540 1404 q12 20 24 30 M872 1300 q-6 20 -16 34 M856 1362 q-12 24 -28 40 M800 1408 q-10 18 -22 30 M600 1470 q8 18 20 28 M676 1462 q2 20 6 32 M744 1464 q-4 16 -12 28" fill="none" stroke={q(HAIR)} strokeWidth={8} opacity={0.5} />
      <path d={FACE} fill="none" stroke={line} strokeWidth={17} />
      <Mouth acting={acting} wow={wow} grin={being("thumb") > 0.5} line={line} q={q} />
      <path d={TASH} fill={q(BEARD)} /><path d="M566 1296 q24 -16 52 -20 M640 1272 q22 0 40 12 M716 1282 q24 -12 48 -8 M784 1282 q16 8 24 18" fill="none" stroke={q(HAIR)} strokeWidth={7} opacity={0.5} />
      <path d="M662 1120 C654 1160 634 1180 618 1196 C598 1218 612 1244 642 1239 C662 1254 718 1253 734 1237 C764 1240 776 1214 752 1192 C738 1176 728 1158 722 1124 Z" fill={q("#D99A75")} /><path d="M622 1190 C598 1214 612 1244 642 1239 C662 1254 716 1254 734 1237 C764 1240 776 1212 752 1188" fill="none" stroke={q(DEEP)} strokeWidth={10} /><ellipse cx={696} cy={1186} rx={19} ry={12} fill={q("#F5D0B2")} opacity={0.8} />
      {[564, 796].map((x, i) => (
        <g key={x}>
          {acting.blink ? <path d={`M${x - 40} 1112 q40 22 80 0`} fill="none" stroke={line} strokeWidth={13} /> : <>
            <ellipse cx={x} cy={1112} rx={41} ry={tall} fill={q(WHITE)} /><circle cx={x + ex} cy={1111 + ey} r={24} fill={q("#3A2418")} /><circle cx={x + ex} cy={1111 + ey} r={13} fill={line} /><circle cx={x + ex - 8} cy={1102 + ey} r={7.5} fill={q("#FFFFFF")} />
            <path d={`M${x - 46} ${1112 - 6 * wow} C${x - 30} ${1080 - 16 * wow + 5 * happy} ${x + 30} ${1080 - 16 * wow + 5 * happy} ${x + 46} ${1110 - 6 * wow}`} fill="none" stroke={line} strokeWidth={13} />
            <path d={`M${x - 36} ${1137 - 7 * happy + 14 * wow} q36 ${14 - 16 * happy} 72 -2`} fill="none" stroke={q(happy > 0.4 ? SKIN : SHADE)} strokeWidth={happy > 0.4 ? 14 : 7} />{happy > 0.4 && <path d={`M${x - 38} ${1134} q38 -9 76 0`} fill="none" stroke={q(SHADE)} strokeWidth={7} />}
          </>}
          <path d={i ? `M718 ${1016 + brow - 10 * think} C756 ${994 + brow - 16 * think} 820 ${990 + brow - 16 * think} 868 ${1018 + brow}` : `M646 ${1016 + brow} C606 ${992 + brow} 540 ${990 + brow} 490 ${1018 + brow}`} fill="none" stroke={q(HAIR)} strokeWidth={25} />
        </g>
      ))}
      <path d="M464 1082 L374 1126" stroke={q(FRAME)} strokeWidth={19} />
      {[[464, 658], [710, 900]].map(([a, b]) => <g key={a}><path d={`M${a + 44} 1046 L${b - 44} 1046 C${b - 12} 1046 ${b} 1062 ${b} 1092 C${b} 1156 ${b - 26} 1190 ${b - 74} 1190 L${a + 74} 1190 C${a + 26} 1190 ${a} 1156 ${a} 1092 C${a} 1062 ${a + 12} 1046 ${a + 44} 1046 Z`} fill={q("#D4E8F2")} fillOpacity={0.14} stroke={q(FRAME)} strokeWidth={15} /><path d={`M${a + 24} 1049 C${a + 60} 1042 ${b - 60} 1042 ${b - 24} 1049`} fill="none" stroke={q(FRAME)} strokeWidth={20} /><path d={`M${b - 56} 1160 L${b - 28} 1102`} stroke="#FFFFFF" strokeWidth={10} opacity={0.55} /></g>)}
      <path d="M658 1084 Q684 1066 710 1084" fill="none" stroke={q(FRAME)} strokeWidth={18} />
      {bare ? <><path d={WAVES} fill={q(HAIR)} stroke={line} strokeWidth={13} /><path d={STRANDS} fill="none" stroke={q(LOCK)} strokeWidth={13} /></> : <>
        <path d="M392 1184 C366 1110 356 1030 366 950 L432 930 C424 990 430 1020 430 1044 C418 1074 406 1120 392 1184 Z M896 1184 C918 1110 922 1030 912 950 L850 930 C868 980 886 1014 888 1054 C892 1092 892 1140 896 1184 Z" fill={q(HAIR)} stroke={line} strokeWidth={12} />
        <HatOf hat={hat} line={line} q={q} />
      </>}
    </g>
  );
}

function Mouth({ acting, wow, grin, line, q }: { acting: Acting; wow: number; grin: boolean; line: string; q: Tone }) {
  if (wow > 0.5) return <g><path d="M628 1330 C634 1308 742 1308 750 1330 C762 1384 738 1430 690 1430 C642 1430 616 1384 628 1330 Z" fill={q(MAW)} stroke={line} strokeWidth={11} /><path d="M650 1410 C662 1386 718 1386 730 1408 C714 1426 668 1426 650 1410 Z" fill={q(TONGUE)} /></g>;
  if (acting.mouth === 2) return <g><path d="M584 1322 C636 1332 746 1330 796 1312 C792 1370 748 1404 692 1404 C634 1404 590 1374 584 1322 Z" fill={q(MAW)} stroke={line} strokeWidth={11} /><path d="M596 1328 C650 1336 736 1334 786 1319 C782 1334 776 1341 768 1345 C716 1353 662 1353 614 1347 C604 1342 598 1336 596 1328 Z" fill={q(WHITE)} /><path d="M634 1388 C654 1364 730 1364 750 1385 C726 1402 658 1403 634 1388 Z" fill={q(TONGUE)} /></g>;
  if (acting.mouth === 1 || grin) return <g><path d="M572 1322 C632 1336 750 1334 808 1310 C798 1362 746 1384 692 1384 C634 1384 584 1366 572 1322 Z" fill={q(grin ? WHITE : MAW)} stroke={line} strokeWidth={11} />{grin ? <path d="M600 1352 q92 20 186 -10" fill="none" stroke={q("#D9D3C8")} strokeWidth={5} /> : <path d="M588 1329 C646 1340 740 1338 796 1318 C790 1334 782 1342 772 1346 C716 1354 662 1354 610 1348 C598 1343 592 1337 588 1329 Z" fill={q(WHITE)} />}<path d="M556 1316 q8 12 18 16 M824 1300 q-6 12 -16 18" fill="none" stroke={q(DEEP)} strokeWidth={9} /></g>;
  return <g><path d="M604 1338 C650 1352 740 1348 786 1328 C770 1364 734 1378 694 1378 C652 1378 622 1366 604 1338 Z" fill={q(LIP)} /><path d="M574 1324 C632 1354 748 1350 808 1310" fill="none" stroke={line} strokeWidth={11} /><path d="M562 1314 q4 12 14 18 M822 1300 q-4 10 -14 16" fill="none" stroke={q(DEEP)} strokeWidth={8} /></g>;
}

function HatOf({ hat, line, q }: { hat: Host["hat"]; line: string; q: Tone }) {
  const s = { stroke: line, strokeWidth: 16 };
  if (hat === "cap") return <g {...s}><path d="M356 976 C348 820 470 728 640 726 C812 728 928 822 918 972 Z" fill={q("#2B4C8C")} /><path d="M640 726 C600 790 590 880 596 968 M640 726 C700 790 720 880 716 968" fill="none" stroke={q("#1C3563")} strokeWidth={10} /><path d="M420 960 C560 916 760 916 930 956 C1010 976 1040 1010 1010 1022 C880 984 560 984 440 1010 C410 1012 400 976 420 960 Z" fill={q("#23407A")} /><circle cx={640} cy={724} r={18} fill={q("#23407A")} /></g>;
  if (hat === "top") return <g {...s}><path d="M430 940 C440 820 430 640 412 540 C540 512 744 512 868 540 C850 640 840 820 850 940 Z" fill={q("#2A2E38")} /><path d="M428 860 C560 890 724 890 852 860 L850 940 L430 940 Z" fill={q("#C2342C")} /><path d="M280 960 C400 900 880 900 1000 960 C1000 1012 280 1012 280 960 Z" fill={q("#2A2E38")} /></g>;
  if (hat === "bowler") return <g {...s}><path d="M404 950 C384 720 500 640 640 640 C782 640 896 720 876 950 Z" fill={q("#5B4030")} /><path d="M400 880 C560 910 724 910 880 880 L878 950 L402 950 Z" fill={q("#241812")} /><path d="M296 950 C420 908 860 908 984 950 C1000 1010 900 1006 640 1000 C380 1006 280 1010 296 950 Z" fill={q("#5B4030")} /></g>;
  if (hat === "straw") return <g {...s}><path d="M430 930 C420 760 520 700 640 700 C762 700 862 760 850 930 Z" fill={q("#E9C46A")} /><path d="M426 866 C560 896 724 896 854 866 L850 936 L430 936 Z" fill={q("#B5452F")} /><path d="M210 966 C380 890 900 890 1070 966 C1080 1024 900 1000 640 996 C380 1000 200 1024 210 966 Z" fill={q("#E9C46A")} /><path d="M280 972 C420 930 860 930 1000 972 M470 800 C560 772 720 772 810 800" fill="none" stroke={q("#B98F35")} strokeWidth={9} /></g>;
  if (hat === "hard") return <g {...s}><path d="M366 958 C356 780 480 690 640 690 C802 690 924 780 914 958 Z" fill={q("#F2B01E")} /><path d="M580 700 C584 660 696 660 700 700 L706 950 L574 950 Z" fill={q("#F7C64A")} /><path d="M320 964 C480 920 800 920 960 964 C968 1014 860 1000 640 994 C420 1000 312 1014 320 964 Z" fill={q("#F2B01E")} /></g>;
  if (hat === "helmet") return <g {...s}><path d="M352 838 C330 660 480 566 640 566 C802 566 952 660 928 838 C880 740 780 700 640 700 C500 700 400 740 352 838 Z" fill={q("#C2342C")} /><path d="M412 740 L386 676 M476 704 L456 612 M556 688 L546 582 M640 684 L640 572 M724 688 L734 582 M804 704 L826 612 M868 740 L894 676" stroke={q("#8F1F1A")} strokeWidth={10} /><path d="M356 1000 C340 800 470 690 640 690 C812 690 940 800 924 1000 L874 1000 C860 960 850 950 830 946 L450 946 C430 950 420 960 406 1000 Z" fill={q("#D3AC52")} /><path d="M364 1000 L352 1236 C384 1256 414 1240 424 1206 L408 1000 Z M916 1000 L926 1236 C900 1256 878 1240 868 1206 L874 1000 Z" fill={q("#D3AC52")} /><path d="M420 868 C560 836 720 836 860 868" fill="none" stroke={q("#8F6E26")} strokeWidth={12} /></g>;
  if (hat === "chef") return <g {...s}><path d="M430 860 C340 850 310 730 400 684 C420 590 540 560 610 610 C680 550 830 570 860 670 C960 700 950 840 852 860 Z" fill={q("#FFFFFF")} /><path d="M424 842 L856 842 L862 960 C720 990 560 990 418 960 Z" fill={q("#FFFFFF")} /><path d="M530 700 q-10 60 6 110 M650 690 q0 60 0 116 M766 706 q8 56 -8 104" fill="none" stroke={q("#C9CED6")} strokeWidth={11} /></g>;
  if (hat === "grad") return <g {...s}><path d="M392 976 L408 820 L872 820 L888 976 C720 930 560 930 392 976 Z" fill={q("#2A2E38")} /><path d="M640 660 L1030 786 L640 896 L250 786 Z" fill={q("#363B48")} /><path d="M640 780 L950 826 L950 960" fill="none" stroke={q("#EDB92E")} strokeWidth={14} /><path d="M930 950 L970 950 L982 1050 L920 1050 Z" fill={q("#EDB92E")} strokeWidth={10} /></g>;
  if (hat === "crown") return <g {...s}><path d="M384 960 L352 700 L496 806 L640 650 L784 806 L928 700 L896 960 C740 924 540 924 384 960 Z" fill={q("#F2B933")} /><path d="M384 960 L378 900 C540 866 740 866 902 900 L896 960 C740 924 540 924 384 960 Z" fill={q("#C9861D")} /><circle cx={640} cy={650} r={24} fill={q("#C2342C")} /><circle cx={352} cy={700} r={20} fill={q("#2F6FB5")} /><circle cx={928} cy={700} r={20} fill={q("#2F6FB5")} /><circle cx={640} cy={830} r={26} fill={q("#C2342C")} strokeWidth={9} /></g>;
  return null;
}
// The outline of each hat, for the paper round it.
const hatEdge: Partial<Record<Host["hat"], string>> = {
  cap: "M356 976 C348 820 470 728 640 706 C812 728 928 822 918 960 C1010 976 1040 1010 1010 1022 L440 1010 Z", top: "M430 940 L412 540 L868 540 L850 940 L1000 960 L1000 1000 L280 1000 L280 960 Z", bowler: "M404 950 C384 720 500 640 640 640 C782 640 896 720 876 950 L990 960 L980 1000 L300 1000 L290 960 Z", straw: "M430 930 C420 760 520 700 640 700 C762 700 862 760 850 930 L1070 966 L1050 1000 L230 1000 L210 966 Z", hard: "M366 958 C356 780 480 690 640 672 C802 690 924 780 914 958 L960 990 L320 990 Z",
  helmet: "M352 838 C330 660 480 566 640 566 C802 566 952 660 928 838 L924 1000 L926 1236 L352 1236 L356 1000 Z", chef: "M430 860 C340 850 310 730 400 684 C420 590 540 560 610 610 C680 550 830 570 860 670 C960 700 950 840 852 860 L862 960 L418 960 Z", grad: "M640 660 L1030 786 L982 1050 L920 1050 L888 976 L392 976 L400 850 L250 786 Z", crown: "M384 960 L352 690 L496 806 L640 636 L784 806 L928 690 L896 960 Z",
};

// ---- The body.
const TEE = "M222 312 C204 317 184 322 176 344 L184 420 L184 460 C222 470 298 470 336 460 L336 420 L344 344 C336 322 316 317 298 312 C286 330 234 330 222 312 Z";
const dark1 = ["M176 330 q30 -16 50 6 q16 24 -10 34 q-30 6 -44 -12 z", "M270 340 q30 -20 56 -4 q22 20 0 38 q-26 6 -36 24 q-26 2 -26 -20 z", "M196 402 q26 -16 48 2 q10 24 -16 32 q-34 4 -42 -14 z", "M288 420 q26 -8 40 10 q6 30 -22 32 q-32 -4 -18 -42 z", "M136 372 q22 -12 34 6 q4 24 -18 26 q-22 -8 -16 -32 z", "M350 362 q26 -12 40 8 q2 26 -24 26 q-22 -8 -16 -34 z", "M238 446 q18 -8 32 4 q2 18 -18 18 q-18 -4 -14 -22 z"];
const light1 = ["M228 344 q20 -12 36 4 q6 20 -18 24 q-26 -6 -18 -28 z", "M246 392 q20 -14 38 0 q6 20 -18 22 q-26 -2 -20 -22 z", "M192 440 q20 -10 38 2 q0 20 -22 20 q-20 -4 -16 -22 z", "M314 384 q18 -8 28 6 q-2 20 -20 18 q-16 -8 -8 -24 z", "M156 344 q18 -10 28 6 q0 18 -18 18 q-16 -8 -10 -24 z", "M334 330 q16 -8 26 6 q0 16 -16 16 q-16 -6 -10 -22 z"];
const lerp = (a: Pt, b: Pt, u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], P = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
export const dim = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("")}`;
// A sleeve. Its sides and cuff are inked; where it joins the shirt it is not.
function sleeveOf(s: Pt, e: Pt, i: number, long: boolean): { shape: string; ink: string } {
  const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1, d: Pt = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], out = i ? -1 : 1, n: Pt = [-d[1] * out, d[0] * out], at = (along: number, k: number): Pt => [s[0] + d[0] * along + n[0] * k, s[1] + d[1] * along + n[1] * k], end = l * (long ? 0.7 : 0.82), [a, b] = long ? [21, 19.5] : [22, 25];
  return {
    shape: `M${P(at(0, a))} C${P(at(-20, a))} ${P(at(-20, -a))} ${P(at(0, -a))} L${P(at(end, -b))} Q${P(at(end + 5, 0))} ${P(at(end, b))} Z`,
    ink: `M${P(at(-11, a * 0.86))} Q${P(at(-6, a))} ${P(at(0, a))} L${P(at(end, b))} ${long ? "M" : `Q${P(at(end + 5, 0))} `}${P(at(end, -b))} L${P(at(l * 0.3, -a - 0.6))}`,
  };
}
// Fingers are fat rounded strokes. All the ink goes first and all the skin
// after it, so that a hand grows out of its arm without a seam.
type Finger = [Pt, Pt, number];
const hands: Record<Hand, { palm: string; fingers: Finger[]; creases?: string }> = {
  down: { palm: "M-3 -13 C10 -17 26 -14 28 0 C28 13 12 17 -3 13 Z", fingers: [[[18, -8], [35, -7], 11], [[20, 0], [39, 1], 11], [[17, 8], [33, 8], 11], [[4, -11], [18, -20], 11]] },
  hip: { palm: "M-3 -12 C10 -17 22 -13 24 0 C24 12 10 15 -3 12 Z", fingers: [[[12, 6], [22, 12], 11], [[14, -4], [29, 0], 12]] },
  point: { palm: "M-4 -15 C8 -20 27 -16 28 -2 C29 14 12 19 -4 15 Z", fingers: [[[16, -9], [58, -12], 13], [[4, -12], [19, -21], 12]], creases: "M28 0 Q19 3 12 1 M25 9 Q18 12 11 9" },
  thumb: { palm: "M-23 -14 C-27 6 -22 25 0 26 C22 26 27 12 25 -6 C22 -18 -6 -22 -23 -14 Z", fingers: [[[-11, -8], [-13, -46], 18]], creases: "M26 -5 Q8 -9 -1 -4 M27 5 Q8 1 -1 5 M24 15 Q8 11 0 14" },
  open: { palm: "M-4 -14 C8 -21 25 -18 28 -2 C29 14 12 20 -4 14 Z", fingers: [[[20, -10], [45, -21], 11], [[24, -3], [51, -7], 11], [[23, 5], [48, 9], 11], [[16, 12], [37, 22], 10], [[2, -12], [13, -34], 12]] },
  chin: { palm: "M-4 -14 C8 -20 26 -17 28 -2 C28 14 12 18 -4 14 Z", fingers: [[[14, 8], [36, 17], 13], [[14, -8], [27, -21], 12]], creases: "M28 -3 Q19 -1 13 -4" },
};
const big = (a: Arm) => (a.hand === "thumb" ? 1.16 : 1), handAt = (a: Arm) => `translate(${P(a.wrist)}) rotate(${a.turn.toFixed(1)}) scale(${big(a)} ${a.flip ? -big(a) : big(a)})`;
const boneOf = (a: Arm, from = 0.45) => `M${P(lerp(a.shoulder, a.elbow, from))} L${P(a.elbow)} L${P(a.wrist)}`;

function ArmOf({ a, i, host, base, line, q, id }: { a: Arm; i: number; host: Host; base: string; line: string; q: Tone; id: string }) {
  const h = hands[a.hand], long = host.wear === "suit" || host.wear === "hoodie", sleeve = sleeveOf(a.shoulder, a.elbow, i, long), folded = a.hand === "chin", from = folded ? (long ? 0.62 : 0.78) : 0.45, cuff = [lerp(a.wrist, a.elbow, 0.04), lerp(a.wrist, a.elbow, 0.24)];
  const shirt = (
    <g key="shirt">
      <path d={sleeve.shape} fill={q(base)} />{host.wear === "camo" && <g clipPath={`url(#${id}${i})`}><Camo q={q} /></g>}
      <path d={sleeve.ink} stroke={line} strokeWidth={5} />
    </g>
  ), below = (
    <g key="arm">
      {!long && <path d={boneOf(a, from)} stroke={line} strokeWidth={33} />}
      <g transform={handAt(a)}>{h.fingers.map(([m, n, w], k) => <path key={k} d={`M${P(m)} L${P(n)}`} stroke={line} strokeWidth={w + 8} />)}<path d={h.palm} fill={q(SKIN)} stroke={line} strokeWidth={8} /></g>
      {!long && <path d={boneOf(a, from)} stroke={q(SKIN)} strokeWidth={25} />}
      <g transform={handAt(a)}><path d={h.palm} fill={q(SKIN)} />{h.fingers.map(([m, n, w], k) => <path key={k} d={`M${P(m)} L${P(n)}`} stroke={q(SKIN)} strokeWidth={w} />)}{h.creases && <path d={h.creases} stroke={q(DEEP)} strokeWidth={3} />}</g>
      {long && <g strokeLinecap="butt"><path d={boneOf(a, from)} stroke={line} strokeWidth={44} /><path d={`M${P(cuff[0])} L${P(cuff[1])}`} stroke={q(host.wear === "suit" ? "#FFFFFF" : dim(base, 0.66))} strokeWidth={34} /><path d={`M${P(lerp(a.shoulder, a.elbow, from))} L${P(a.elbow)} L${P(cuff[1])}`} stroke={q(base)} strokeWidth={34} /></g>}
    </g>
  );
  // A folded arm lies on its sleeve; any other comes out of it.
  return <g strokeLinecap="round" strokeLinejoin="round" fill="none">{folded ? [shirt, below] : [below, shirt]}</g>;
}
const Camo = ({ q }: { q: Tone }) => <>{dark1.map((d) => <path key={d} d={d} fill={q("#3B472B")} />)}{light1.map((d) => <path key={d} d={d} fill={q("#8C9B63")} />)}</>;

function Trunk({ host, base, line, q, id, breath }: { host: Host; base: string; line: string; q: Tone; id: string; breath: number }) {
  const trim = host.wear === "camo" ? "#2D3724" : dim(base, 0.68);
  return (
    <g strokeLinejoin="round" strokeLinecap="round" transform={`translate(0 ${(-breath * 0.6).toFixed(2)})`}>
      <path d={TEE} fill={q(base)} stroke={line} strokeWidth={5} />
      {host.wear === "camo" && <g clipPath={`url(#${id}t)`}><Camo q={q} /></g>}
      <path d="M336 460 L336 420 L343 350 C330 400 318 440 292 466 Z" fill="#000000" opacity={0.14} /><path d={TEE} fill="none" stroke={line} strokeWidth={5} />
      {host.wear === "suit" ? <><path d="M224 311 L260 396 L296 311 C284 326 236 326 224 311 Z" fill={q("#FFFFFF")} stroke={line} strokeWidth={4} /><path d="M253 328 L267 328 L273 388 L260 404 L247 388 Z" fill={q("#B9322B")} stroke={line} strokeWidth={4} /><path d="M222 309 L236 360 L260 414 L222 374 L212 344 Z M298 309 L284 360 L260 414 L298 374 L308 344 Z" fill={q(trim)} stroke={line} strokeWidth={4} /><path d="M260 414 L260 466" stroke={line} strokeWidth={4} /></>
        : host.wear === "hoodie" ? <><path d="M212 310 C218 344 302 344 308 310 C324 326 306 356 260 356 C214 356 196 326 212 310 Z" fill={q(trim)} stroke={line} strokeWidth={5} /><path d="M243 354 L241 386 M277 354 L279 386" stroke={q(WHITE)} strokeWidth={5} /><path d="M220 414 L300 414 L314 450 L206 450 Z" fill={q(dim(base, 0.88))} stroke={line} strokeWidth={4} /></>
        : <><path d="M224 313 C236 335 284 335 296 313" fill="none" stroke={line} strokeWidth={15} /><path d="M224 312 C236 334 284 334 296 312" fill="none" stroke={q(trim)} strokeWidth={8} /></>}
    </g>
  );
}

const LEGS = [[236, 228], [284, 292]] as const, HEAD = "translate(260 312) scale(0.232) translate(-640 -1548)";
// `edge`: the paper left round the figure where it was cut out. `print`: the
// two inks of a banknote, when the picture has no other colours.
export function Me({ host, acting, height, flip = false, edge = "#FFFAF0", print, style }: { host: Host; acting: Acting; height: number; flip?: boolean; edge?: string | null; print?: [string, string]; style?: CSSProperties }) {
  const id = "me" + useId().replace(/[^\w-]/g, ""), q: Tone = print ? (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), k = Math.min(1, ((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 1.12); return `#${[1, 3, 5].map((i) => Math.round(parseInt(print[0].slice(i, i + 2), 16) * (1 - k) + parseInt(print[1].slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`; } : (hex) => hex;
  const long = host.wear === "suit" || host.wear === "hoodie", line = print ? print[0] : INK, base = host.wear === "camo" ? "#6B7845" : host.coat, pants = host.wear === "suit" ? dim(host.coat, 0.82) : "#3A4A6B", { left, right, over } = armsAt(acting), arms = [left, right], turn = `translate(0 ${(-acting.up * ME.tall * 0.55).toFixed(2)}) rotate(${(acting.lean * 57.3).toFixed(2)} 260 470)`, nod = `rotate(${(acting.lean * 80 + (acting.to === "think" ? 5 * acting.u : 0) - (acting.mouth ? 1 : 0)).toFixed(2)} 260 306)`;
  const draw = (a: Arm, i: number): ReactNode => <ArmOf key={i} {...{ a, i, host, base, line, q, id }} />;
  const paper = edge && (
    <g fill={edge} stroke={edge} strokeLinejoin="round" strokeLinecap="round">
      {LEGS.map(([a, c]) => <path key={a} d={`M${a} 450 L${c} 520`} strokeWidth={56} strokeLinecap="butt" fill="none" />)}{LEGS.map(([, c]) => <path key={c} d={`M${c - 27} 549 C${c - 30} 526 ${c - 16} 518 ${c} 518 C${c + 16} 518 ${c + 30} 526 ${c + 27} 549 Z`} strokeWidth={16} />)}
      <g transform={turn}>
        <path d={TEE} strokeWidth={17} /><path d="M260 290 L260 320" strokeWidth={70} />
        {arms.map((a, i) => <g key={i} fill="none"><path d={boneOf(a)} strokeWidth={long ? 56 : 44} /><path d={sleeveOf(a.shoulder, a.elbow, i, long).shape} fill={edge} strokeWidth={17} /><g transform={handAt(a)}><path d={hands[a.hand].palm} fill={edge} strokeWidth={19} />{hands[a.hand].fingers.map(([m, n, w], k) => <path key={k} d={`M${P(m)} L${P(n)}`} strokeWidth={w + 19} />)}</g></g>)}
        <g transform={nod}><g transform={HEAD} strokeWidth={70}>{[FACE, ...EARS, BEARDED, host.hat === "none" ? WAVES : hatEdge[host.hat] ?? WAVES].map((d) => <path key={d} d={d} />)}</g></g>
      </g>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${ME.w} ${ME.h}`} width={(height * ME.w) / ME.h} height={height} style={{ display: "block", ...style }} aria-hidden>
      <defs>{[["t", TEE], ...arms.map((a, i) => [String(i), sleeveOf(a.shoulder, a.elbow, i, long).shape])].map(([k, d]) => <clipPath key={k} id={id + k}><path d={d} /></clipPath>)}</defs>
      <ellipse cx={260} cy={548} rx={96} ry={9} fill="#000000" opacity={0.22} />
      <g transform={flip ? `translate(${ME.w} 0) scale(-1 1)` : undefined}>
        {paper}
        {LEGS.map(([a, c], i) => <g key={a} strokeLinejoin="round"><path d={`M${a - 23} 448 L${c - 20} 526 L${c + 20} 526 L${a + 23} 448 Z`} fill={q(pants)} stroke={line} strokeWidth={5} />{!i && <path d="M236 448 L284 448 L284 468 L236 468 Z" fill={q(pants)} />}<path d={`M${c - 27} 549 C${c - 30} 526 ${c - 16} 518 ${c} 518 C${c + 16} 518 ${c + 30} 526 ${c + 27} 549 Z`} fill={q(host.wear === "suit" ? "#3B2A20" : "#F4F1EA")} stroke={line} strokeWidth={5} /><path d={`M${c - 25} 542 L${c + 25} 542`} stroke={q(host.wear === "suit" ? "#1C1512" : "#8C9B63")} strokeWidth={5} /></g>)}
        <g transform={turn}>
          <path d="M234 284 L234 314 C244 330 276 330 286 314 L286 284 Z" fill={q(SHADE)} stroke={line} strokeWidth={5} strokeLinejoin="round" />
          <Trunk {...{ host, base, line, q, id }} breath={acting.breath} />
          {draw(left, 0)}{!over && draw(right, 1)}
          <g transform={nod}><g transform={HEAD}><Head acting={acting} hat={host.hat} line={line} q={q} /></g></g>
          {over && draw(right, 1)}
        </g>
      </g>
    </svg>
  );
}
