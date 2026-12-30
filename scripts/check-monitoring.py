"""Check the provisioned monitoring stack on localhost without adding sample orders."""

import base64
import json
import os
import time
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def read(url, headers=None):
    with urlopen(Request(url, headers=headers or {}), timeout=8) as response:
        return json.load(response)


def query(expression):
    result = read("http://127.0.0.1:9090/api/v1/query?" + urlencode({"query": expression}))
    if result["status"] != "success":
        raise RuntimeError(f"Failed query {expression}")
    return result["data"]["result"]


def check():
    login = "admin:" + os.environ["GRAFANA_ADMIN_PASSWORD"]
    headers = {"Authorization": "Basic " + base64.b64encode(login.encode()).decode()}
    api = "http://127.0.0.1:3000/api"
    deadline = time.monotonic() + 120
    while True:
        try:
            dashboard = read(api + "/dashboards/uid/kova-overview", headers)["dashboard"]
            source = read(api + "/datasources/uid/kova-prometheus/health", headers)
            if source["status"] != "OK":
                raise RuntimeError("Grafana data source unavailable")
            for metric in ("up", "kova_database_up", "kova_redis_up"):
                results = query(metric + '{job="kova"}')
                if not results or results[0]["value"][1] != "1":
                    raise RuntimeError(f"Not ready: {metric}")
            break
        except (URLError, TimeoutError, RuntimeError):
            if time.monotonic() > deadline:
                raise
            time.sleep(3)

    checks = 0
    for panel in dashboard["panels"]:
        for target in panel.get("targets", []):
            query(target["expr"])
            checks += 1
    if not checks:
        raise RuntimeError("Dashboard has no queries")
    rules = read("http://127.0.0.1:9090/api/v1/rules")["data"]["groups"]
    alerts = [rule for group in rules if group["name"] == "kova" for rule in group["rules"]]
    if len(alerts) != 4 or any(rule["health"] == "err" for rule in alerts):
        raise RuntimeError("Missing or invalid Kova alert rules")
    print(f"Grafana connected. {checks} dashboard queries and {len(alerts)} alert rules validated.")


if __name__ == "__main__":
    check()
