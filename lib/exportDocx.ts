// Builds an editable Word document from the printed report on the page. Each report sheet becomes
// its own section (wide sheets landscape), headings, paragraphs, lists and tables stay editable, and
// every chart is placed as a picture.
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  PageNumber,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type ISectionOptions,
  type ParagraphChild,
} from "docx";

type Block = Paragraph | Table;

const FONT = "Calibri";
const A4 = { width: 11906, height: 16838 }; // twips
const MARGIN = 1134; // 2 cm
const PX_PER_CM = 37.8;

type Style = {
  bold?: boolean;
  italics?: boolean;
  size?: number;
  color?: string;
};

function clean(t: string) {
  return t.replace(/\s+/g, " ");
}

// Runs for the inline content of an element: text, bold and italic, line breaks.
function runs(el: Node, style: Style = {}): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  el.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = clean(n.textContent ?? "");
      if (t) out.push(new TextRun({ text: t, font: FONT, ...style }));
      return;
    }
    if (!(n instanceof HTMLElement) || n.classList.contains("no-print")) return;
    const tag = n.tagName.toLowerCase();
    if (tag === "br") {
      out.push(new TextRun({ text: "", break: 1, font: FONT, ...style }));
      return;
    }
    if (tag === "svg") return;
    const s = { ...style };
    if (tag === "b" || tag === "strong" || tag === "th") s.bold = true;
    if (tag === "i" || tag === "em") s.italics = true;
    if (tag === "sub" || tag === "sup") {
      out.push(
        new TextRun({
          text: clean(n.textContent ?? ""),
          font: FONT,
          ...s,
          subScript: tag === "sub",
          superScript: tag === "sup",
        }),
      );
      return;
    }
    out.push(...runs(n, s));
  });
  return out;
}

function trimRuns(r: ParagraphChild[]) {
  return r.length ? r : [new TextRun({ text: "", font: FONT })];
}

const STYLE_PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-opacity",
  "opacity",
  "font-size",
  "font-weight",
  "font-family",
  "text-anchor",
  "dominant-baseline",
  "visibility",
  "display",
];

// An SVG chart as a PNG at twice its size, for a sharp picture in Word.
async function svgToPng(
  svg: SVGSVGElement,
): Promise<{ data: Uint8Array; w: number; h: number } | null> {
  const box = svg.viewBox.baseVal;
  const w = box && box.width ? box.width : svg.clientWidth || 600;
  const h = box && box.height ? box.height : svg.clientHeight || 400;
  const copy = svg.cloneNode(true) as SVGSVGElement;
  // Styles from the stylesheet (class names) don't travel with the picture: copy them on.
  const from = [svg, ...svg.querySelectorAll("*")];
  const to = [copy, ...copy.querySelectorAll("*")];
  from.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const t = to[i] as SVGElement;
    for (const prop of STYLE_PROPS) {
      const val = cs.getPropertyValue(prop);
      if (val) t.style.setProperty(prop, val);
    }
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(w));
  copy.setAttribute("height", String(h));
  copy.style.fontFamily = "Arial, Helvetica, sans-serif";
  const xml = new XMLSerializer().serializeToString(copy);
  const url = URL.createObjectURL(
    new Blob([xml], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => {
      img.onload = () => ok();
      img.onerror = () => bad(new Error("chart image"));
      img.src = url;
    });
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) =>
      canvas.toBlob(ok, "image/png"),
    );
    if (!blob) return null;
    return { data: new Uint8Array(await blob.arrayBuffer()), w, h };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The chart pictures fit the text width.
async function image(
  svg: SVGSVGElement,
  maxCm: number,
): Promise<ImageRun | null> {
  const png = await svgToPng(svg);
  if (!png) return null;
  const widthPx = Math.min(maxCm * PX_PER_CM, png.w * 1.2);
  return new ImageRun({
    type: "png",
    data: png.data,
    transformation: { width: widthPx, height: (widthPx * png.h) / png.w },
  });
}

async function picture(
  svg: SVGSVGElement,
  maxCm: number,
): Promise<Paragraph | null> {
  const img = await image(svg, maxCm);
  if (!img) return null;
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    children: [img],
  });
}

// Small charts sit two to a row, as on the page; their notes follow the pair.
async function pairs(el: HTMLElement, textCm: number, out: Block[]) {
  const figs = [...el.children].filter(
    (c): c is HTMLElement => c instanceof HTMLElement,
  );
  for (let i = 0; i < figs.length; i += 2) {
    const row = figs.slice(i, i + 2);
    const imgs: ParagraphChild[] = [];
    for (const f of row) {
      const svg = f.querySelector("svg");
      const img = svg ? await image(svg, textCm / 2 - 0.3) : null;
      if (img) imgs.push(img, new TextRun({ text: "  " }));
    }
    if (imgs.length)
      out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 40 },
          children: imgs,
        }),
      );
    for (const f of row) {
      f.querySelectorAll("figcaption:not(.no-print)").forEach((c) =>
        out.push(
          new Paragraph({ children: runs(c, { size: 16, italics: true }) }),
        ),
      );
    }
  }
}

function cellText(td: HTMLElement, header: boolean, size: number): Paragraph[] {
  // A cell can hold several lines (br) or blocks; keep it to paragraphs of runs.
  return [
    new Paragraph({
      alignment:
        td.classList.contains("text") || td.classList.contains("loc")
          ? AlignmentType.LEFT
          : AlignmentType.CENTER,
      children: trimRuns(runs(td, { size, bold: header || undefined })),
    }),
  ];
}

function table(el: HTMLTableElement, small: boolean): Table {
  const size = small ? 14 : 17; // half-points
  const rows: TableRow[] = [];
  el.querySelectorAll(
    ":scope > thead > tr, :scope > tbody > tr, :scope > tr, :scope > tfoot > tr",
  ).forEach((tr) => {
    const header = tr.parentElement?.tagName === "THEAD";
    const cells = [...tr.children].filter(
      (c): c is HTMLTableCellElement => c instanceof HTMLTableCellElement,
    );
    if (cells.length === 0) return;
    rows.push(
      new TableRow({
        tableHeader: header,
        cantSplit: true,
        children: cells.map(
          (c) =>
            new TableCell({
              columnSpan: c.colSpan > 1 ? c.colSpan : undefined,
              rowSpan: c.rowSpan > 1 ? c.rowSpan : undefined,
              verticalAlign: VerticalAlign.CENTER,
              shading: header
                ? { type: ShadingType.CLEAR, color: "auto", fill: "E8EEF6" }
                : undefined,
              margins: { top: 30, bottom: 30, left: 60, right: 60 },
              children: cellText(c, header || c.tagName === "TH", size),
            }),
        ),
      }),
    );
  });
  const line = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: line,
      bottom: line,
      left: line,
      right: line,
      insideHorizontal: line,
      insideVertical: line,
    },
    rows,
  });
}

async function blocks(el: HTMLElement, textCm: number, out: Block[]) {
  for (const n of [...el.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = clean(n.textContent ?? "").trim();
      if (t)
        out.push(
          new Paragraph({ children: [new TextRun({ text: t, font: FONT })] }),
        );
      continue;
    }
    if (!(n instanceof HTMLElement) && !(n instanceof SVGSVGElement)) continue;
    if (n instanceof SVGSVGElement) {
      const p = await picture(n, textCm);
      if (p) out.push(p);
      continue;
    }
    if (n.classList.contains("no-print") || n.classList.contains("draft-mark"))
      continue;
    const tag = n.tagName.toLowerCase();
    switch (tag) {
      case "h1":
        out.push(
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            children: runs(n),
          }),
        );
        break;
      case "h2":
        out.push(
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs(n) }),
        );
        break;
      case "h3":
        out.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: clean(n.textContent ?? "").toUpperCase(),
                font: FONT,
              }),
            ],
          }),
        );
        break;
      case "h4":
        out.push(
          new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(n) }),
        );
        break;
      case "p": {
        const caption = n.classList.contains("caption");
        const small =
          n.classList.contains("small") || n.classList.contains("chart-note");
        out.push(
          new Paragraph({
            alignment: caption ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
            spacing: { after: 120 },
            children: trimRuns(
              runs(n, {
                bold: caption || undefined,
                size: small ? 18 : undefined,
                italics: n.classList.contains("equation") || undefined,
              }),
            ),
          }),
        );
        break;
      }
      case "figcaption": {
        const legend = n.querySelector<HTMLElement>(".grading-legend");
        if (legend) {
          const title = n.querySelector("b");
          if (title)
            out.push(
              new Paragraph({
                keepNext: true,
                children: [
                  new TextRun({
                    text: clean(title.textContent ?? ""),
                    bold: true,
                    font: FONT,
                  }),
                ],
              }),
            );
          out.push(
            new Paragraph({ keepNext: true, children: swatches(legend) }),
          );
          break;
        }
        out.push(
          new Paragraph({ children: runs(n, { size: 16, italics: true }) }),
        );
        break;
      }
      case "ul":
      case "ol":
        n.querySelectorAll(":scope > li").forEach((li, i) => {
          out.push(
            new Paragraph({
              spacing: { after: 60 },
              indent: { left: 360, hanging: 360 },
              children: [
                new TextRun({
                  text: tag === "ol" ? `${i + 1}.\t` : "•\t",
                  font: FONT,
                }),
                ...runs(li),
              ],
            }),
          );
        });
        break;
      case "table":
        out.push(table(n as HTMLTableElement, n.classList.contains("tight")));
        out.push(new Paragraph({ children: [] }));
        break;
      case "dl": {
        const items = [...n.children];
        for (let i = 0; i < items.length; i += 2) {
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `${clean(items[i].textContent ?? "")}: `,
                  bold: true,
                  font: FONT,
                }),
                ...runs(items[i + 1] ?? document.createElement("span")),
              ],
            }),
          );
        }
        break;
      }
      default:
        if (n.classList.contains("chart-legend")) {
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: swatches(n),
            }),
          );
          break;
        }
        // Two charts side by side on the page: half width each in Word.
        if (
          n.classList.contains("chart-pair") ||
          n.classList.contains("chart-grid")
        ) {
          await pairs(n, textCm, out);
          break;
        }
        await blocks(n, textCm, out);
    }
  }
}

// A legend: a coloured square and the name for each series.
function swatches(el: HTMLElement): ParagraphChild[] {
  const parts: ParagraphChild[] = [];
  el.querySelectorAll(":scope > span").forEach((sp) => {
    const i = sp.querySelector("i");
    const hex = i ? rgbHex(getComputedStyle(i).backgroundColor) : "666666";
    parts.push(
      new TextRun({ text: "■ ", color: hex, font: FONT, size: 16 }),
      new TextRun({
        text: `${clean(sp.textContent ?? "").trim()}    `,
        font: FONT,
        size: 16,
      }),
    );
  });
  return parts;
}

function rgbHex(c: string) {
  const m = c.match(/\d+/g);
  if (m && m.length >= 3)
    return m
      .slice(0, 3)
      .map((x) => Number(x).toString(16).padStart(2, "0"))
      .join("");
  return c.startsWith("#") ? c.slice(1) : "666666";
}

function wrap(el: HTMLElement) {
  const d = document.createElement("div");
  d.appendChild(el.cloneNode(true));
  return d;
}

export async function exportReportDocx(
  paper: HTMLElement,
  opts: { title: string; org: string; fileName: string },
) {
  const sections: ISectionOptions[] = [];
  const sheets = [...paper.querySelectorAll<HTMLElement>(":scope > .sheet")];
  for (const sheet of sheets) {
    const wide = sheet.classList.contains("wide");
    const cover = sheet.classList.contains("cover");
    const pageW = wide ? A4.height : A4.width;
    const textCm = ((pageW - 2 * MARGIN) / 567) * 0.98;
    const body =
      sheet.querySelector<HTMLElement>(":scope > .sheet-body") ?? sheet;
    const children: Block[] = [];
    if (cover) {
      // The cover: centred, a third of the way down, bigger type.
      children.push(
        ...Array.from({ length: 6 }, () => new Paragraph({ children: [] })),
      );
      for (const el of [...body.children] as HTMLElement[]) {
        if (el.classList.contains("draft-mark")) continue;
        const tag = el.tagName.toLowerCase();
        if (tag === "dl") {
          await blocks(
            el.parentElement === body ? wrap(el) : el,
            textCm,
            children,
          );
          continue;
        }
        const size = tag === "h1" ? 44 : tag === "h2" ? 32 : 24;
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {
              before: tag === "h2" ? 240 : 120,
              after: tag === "h2" ? 480 : 120,
            },
            children: trimRuns(
              runs(el, {
                size,
                bold: tag === "h1" || tag === "h2" || undefined,
              }),
            ),
          }),
        );
      }
    } else {
      await blocks(body, textCm, children);
    }
    sections.push({
      properties: {
        page: {
          size: {
            width: A4.width,
            height: A4.height,
            orientation: wide
              ? PageOrientation.LANDSCAPE
              : PageOrientation.PORTRAIT,
          },
          margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        },
        verticalAlign: cover ? VerticalAlign.CENTER : undefined,
      },
      headers: cover
        ? undefined
        : {
            default: new Header({
              children: [
                new Paragraph({
                  border: {
                    bottom: {
                      style: BorderStyle.SINGLE,
                      size: 6,
                      color: "257DE0",
                      space: 4,
                    },
                  },
                  children: [
                    new TextRun({
                      text: opts.title,
                      font: FONT,
                      size: 16,
                      color: "444444",
                    }),
                  ],
                }),
              ],
            }),
          },
      footers: cover
        ? undefined
        : {
            default: new Footer({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Prepared by ${opts.org}`,
                      font: FONT,
                      size: 16,
                      italics: true,
                      bold: true,
                    }),
                    new TextRun({ text: "\t", font: FONT }),
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      font: FONT,
                      size: 16,
                    }),
                  ],
                  tabStops: [
                    { type: "right", position: (pageW - 2 * MARGIN) as number },
                  ],
                }),
              ],
            }),
          },
      children,
    });
  }
  const doc = new Document({
    creator: opts.org,
    title: opts.title,
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 21 },
          paragraph: { spacing: { after: 80 } },
        },
      },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          run: { size: 40, bold: true, font: FONT },
          paragraph: { spacing: { after: 240 } },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 26, bold: true, font: FONT },
          paragraph: { spacing: { before: 240, after: 120 }, keepNext: true },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 22, bold: true, font: FONT },
          paragraph: { spacing: { before: 180, after: 80 }, keepNext: true },
        },
      ],
    },
    sections,
  });
  const blob = await Packer.toBlob(doc);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = opts.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
