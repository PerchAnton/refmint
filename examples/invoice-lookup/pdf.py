"""Build deterministic sample invoices and check their text and payment links."""
import argparse
import json
import subprocess
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

HERE = Path(__file__).resolve().parent
sample = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {sample,references} from './model.mjs';"
    "console.log(JSON.stringify({...sample,printed:references.format(sample.code).toUpperCase()}));"
], cwd=HERE))
ink, muted, green = "#153930", "#47675F", "#00624C"
qr = QrCodeWidget(sample["payment"]).qr
qr.make()
size = qr.getModuleCount()
cells = [(x + 4, y + 4) for y in range(size) for x in range(size) if qr.isDark(y, x)]
side = size + 8  # Four-module quiet zone on each edge.


def invoice(enabled):
    data = BytesIO()
    c = canvas.Canvas(data, pagesize=A4, invariant=1)
    c.setTitle("Sample invoice " + sample["number"])
    c.setAuthor("RefMint examples")
    height = A4[1]

    def text(x, top, value, pt=11, font="Helvetica", color=ink, right=False):
        c.setFillColor(HexColor(color))
        c.setFont(font, pt)
        draw = c.drawRightString if right else c.drawString
        draw(x, height - top, value)

    def box(x, top, w, h, fill):
        c.setFillColor(HexColor(fill))
        c.rect(x, height - top - h, w, h, stroke=0, fill=1)

    bold = "Helvetica-Bold"
    box(0, 0, A4[0], 9, green)
    text(46, 64, "Juniper Studio", 19, bold)
    text(548, 62, "SAMPLE  /  NO PAYMENT DUE", 9, bold, muted, right=True)
    text(46, 135, "Invoice", 34, bold)
    text(548, 131, sample["number"], 18, bold, right=True)
    box(46, 157, 502, 1, "#C9DAD6")
    for x, label, value in [(46, "BILL TO", "River House"), (256, "ISSUED", "2 Dec 2026"),
                            (430, "DUE DATE", "16 Dec 2026")]:
        text(x, 189, label, 9, bold, muted)
        text(x, 211, value, 13)
    box(46, 252, 502, 33, ink)
    for x, title in [(58, "DESIGN SERVICES"), (323, "HOURS"), (427, "RATE"), (535, "AMOUNT")]:
        text(x, 273, title, 9, bold, "#FFFFFF", right=x != 58)
    rows = [("Layout design", 6, 90), ("Illustration", 3, 80), ("Proofreading", 1, 60)]
    total = 0
    for i, (label, hours, rate) in enumerate(rows):
        y = 313 + i * 42
        text(58, y, label)
        total += hours * rate
        for x, item in [(323, str(hours)), (427, f"${rate:.2f}"), (535, f"${hours * rate:.2f}")]:
            text(x, y, item, right=True)
        box(46, y + 14, 502, .65, "#C9DAD6")
    assert sample["amount"] == f"${total:.2f}"
    text(58, 451, "Amount due  /  USD", 13, bold)
    text(535, 453, sample["amount"], 23, bold, green, right=True)

    box(46, 499, 502, 108, "#F1F5F2")
    box(59, 509, 88, 88, "#FFFFFF")
    step = 88 / side
    for x, y in cells:
        box(59 + x * step, 509 + y * step, step, step, ink)
    text(165, 535, "Payment", 13, bold)
    text(165, 556, "Scan the QR code or open the payment link.")
    text(165, 578, sample["payment"], 11, bold, green)
    c.linkURL(sample["payment"], (165, height - 583, 337, height - 565))
    if enabled:
        box(46, 644, 502, 80, "#FFF4D9")
        box(46, 644, 4, 80, "#C17C16")
        text(63, 671, "Reference for questions", 11, bold)
        text(63, 703, sample["printed"], 19, "Courier-Bold")
    box(46, 758, 502, 1, "#C9DAD6")
    text(46, 786, "Questions?", 11, bold)
    text(116, 786, sample["contact"].removeprefix("mailto:"), color=green)
    c.linkURL(sample["contact"], (116, height - 790, 224, height - 772))
    text(548, 786, "Synthetic data   /   1 of 1", 10, color=muted, right=True)
    c.save()

    reader = PdfReader(data)
    assert len(reader.pages) == 1
    page = reader.pages[0]
    content = page.extract_text()
    assert all(sample[key] in content for key in ("number", "amount", "payment"))
    assert ("Reference for questions" in content) == enabled
    assert (sample["printed"] in content) == enabled
    links = [a.get_object()["/A"]["/URI"] for a in page["/Annots"]]
    assert links == [sample["payment"], sample["contact"]]
    return data.getvalue()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    path = "".join(f"M{x} {y}h1v1h-1z" for x, y in cells)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side} {side}" '
           f'shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/>'
           f'<path fill="{ink}" d="{path}"/></svg>\n')
    for name, data in [("invoice.pdf", invoice(False)), ("invoice-with-reference.pdf", invoice(True)),
                       ("pay.svg", svg.encode())]:
        if args.check:
            if (HERE / name).read_bytes() != data:
                raise SystemExit(f"Rebuild {name}")
        else:
            (HERE / name).write_bytes(data)
        print(name, "OK")


if __name__ == "__main__":
    main()
