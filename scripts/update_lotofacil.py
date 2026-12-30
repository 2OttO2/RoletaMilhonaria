
import json
import time
import urllib.request
from pathlib import Path
from datetime import datetime, timezone
from urllib.error import URLError, HTTPError

BASE_URL = "https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil"

OUTPUT = Path("public/data/lotofacil.json")

TOTAL_DRAWS = 100

HEADERS = {
    "User-Agent": "Mozilla/5.0 RoletaMilhonaria/1.0",
    "Accept": "application/json",
    "Referer": "https://loterias.caixa.gov.br/",
}


def fetch_json(url):
    for attempt in range(5):
        try:
            request = urllib.request.Request(
                url,
                headers=HEADERS
            )

            with urllib.request.urlopen(request, timeout=60) as response:
                return json.loads(response.read().decode("utf-8"))

        except (URLError, HTTPError, TimeoutError, json.JSONDecodeError) as error:
            if attempt == 4:
                raise RuntimeError(
                    f"Falha ao consultar {url}: {error}"
                ) from error

            wait = 2 ** (attempt + 1)
            print(f"Erro na consulta. Nova tentativa em {wait}s...", flush=True)
            time.sleep(wait)


def normalize_draw(item):
    contest = int(item["numero"])

    raw_numbers = item.get(
        "listaDezenas",
        item.get("dezenas")
    )

    if not raw_numbers:
        raise ValueError(
            f"Dezenas não encontradas no concurso {contest}"
        )

    numbers = sorted(int(n) for n in raw_numbers)

    if len(numbers) != 15 or len(set(numbers)) != 15:
        raise ValueError(f"Concurso inválido: {contest}")

    if any(n < 1 or n > 25 for n in numbers):
        raise ValueError(f"Dezena inválida no concurso {contest}")

    return {
        "contest": contest,
        "date": item["dataApuracao"],
        "numbers": numbers,
    }


def main():
    print("Consultando último concurso na Caixa...", flush=True)

    latest_data = fetch_json(BASE_URL)
    latest_contest = int(latest_data["numero"])

    first_contest = max(1, latest_contest - TOTAL_DRAWS + 1)

    print(f"Último concurso: {latest_contest}", flush=True)
    print(f"Baixando concursos {first_contest} até {latest_contest}...", flush=True)

    draws = []

    for contest in range(first_contest, latest_contest + 1):
        print(
            f"Baixando concurso {contest}/{latest_contest}...",
            flush=True
        )

        data = (
            latest_data
            if contest == latest_contest
            else fetch_json(f"{BASE_URL}/{contest}")
        )

        draw = normalize_draw(data)

        if draw["contest"] != contest:
            raise ValueError(
                f"Esperado concurso {contest}, "
                f"recebido {draw['contest']}"
            )

        draws.append(draw)

        time.sleep(0.15)

    database = {
        "source": "CAIXA - Portal de Loterias",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "latestContest": latest_contest,
        "draws": draws,
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    temporary = OUTPUT.with_suffix(".tmp")

    with temporary.open("w", encoding="utf-8") as file:
        json.dump(
            database,
            file,
            ensure_ascii=False,
            separators=(",", ":")
        )

    temporary.replace(OUTPUT)

    print("\nAtualização concluída!", flush=True)
    print(f"Concursos armazenados: {len(draws)}", flush=True)
    print(f"Último concurso: {latest_contest}", flush=True)
    print(f"Arquivo salvo em: {OUTPUT}", flush=True)


if __name__ == "__main__":
    main()

