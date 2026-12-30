"""Read-only checks for a seeded local Kova build. No credentials required."""

import argparse
import json
import re
import time
from datetime import date, timedelta
from decimal import Decimal
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def smoke(port):
    origin = f"http://127.0.0.1:{port}"

    def fetch(path, payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(origin + path, data=data)
        if data is not None:
            request.add_header("Content-Type", "application/json")
        with urlopen(request, timeout=10) as response:
            return response.read().decode()

    def api(path, payload=None):
        return json.loads(fetch("/api/v1/" + path, payload), parse_float=Decimal)

    check(api("health")["status"] == "UP", "API is unhealthy")
    try:
        fetch("/actuator/prometheus")
    except HTTPError as error:
        check(error.code in (401, 403, 404), "Unexpected management endpoint response")
    else:
        raise RuntimeError("Metrics path must be blocked on the storefront port")
    html = fetch("/")
    asset = re.search(r'src="(/assets/index-[\w-]+\.js)"', html)
    check('id="root"' in html and asset, "Missing bundled React application")
    script = fetch(asset.group(1))
    check(len(script) > 1000 and "<!doctype" not in script[:50].lower(), "Missing JavaScript")
    check('id="root"' in fetch("/reserve"), "SPA route did not resolve")

    # The server can accept HTTP while the initial seed transaction is committing.
    deadline = time.monotonic() + 45
    while True:
        page = api("menu?size=10")
        if page["content"]:
            break
        check(time.monotonic() < deadline, "Expected a seeded menu")
        time.sleep(1)
    check(page == api("menu?size=10"), "Repeated menu reads disagree")
    product = api("menu/sea-salt-mocha")
    quote = api(f"menu/{product['id']}/quote", {"quantity": 2})
    check(quote["lineTotal"] == product["price"] * 2, "Price quote disagrees with menu")
    tomorrow = date.today() + timedelta(days=1)
    slots = api(f"reservations/availability?date={tomorrow}")["slots"]
    check(slots and "reservedTables" in slots[0], "Missing reservation availability")
    print(f"Storefront, menu, pricing and {len(slots)} reservation slots passed on {origin}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    smoke(parser.parse_args().port)
