#!/usr/bin/env python3
"""Генератор QR-кода для ссылки (например, на GitHub Pages с web-версией).

Использование:
    python scripts/make-qr.py <URL> <выход.png>

Пример:
    python scripts/make-qr.py https://ivanov.github.io/lets-meet/ qr.png

Зависимость: pip install "qrcode[pil]"
"""
import sys

try:
    import qrcode
except ImportError:
    sys.exit(
        "Не установлена библиотека qrcode. Выполните:\n"
        "    pip install \"qrcode[pil]\"\n"
        "и повторите команду."
    )


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit("Использование: python scripts/make-qr.py <URL> <выход.png>")
    url, out = sys.argv[1].strip(), sys.argv[2]
    if not url:
        sys.exit("URL не может быть пустым")

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    img.save(out)
    print(f"QR-код сохранён: {out}")
    print(f"Ссылка: {url}")


if __name__ == "__main__":
    main()
