
import json
import time
import urllib.request
from pathlib import Path
from datetime import datetime, timezone

BASE_URL = "https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil"

OUTPUT = Path("public/data/lotofacil.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 RoletaMilhonaria/1.0",
    "Accept": "application/json, text/plain, */*",
    "Referer": "https://loterias.caixa.gov.br/",
}

def fetch_json(url):
    for attempt in range(5):
        try:
            request = urllib.request.Request(
                url,
                headers=HEADERS
            )

            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))

        except Exception as error:
            if attempt == 4:
                raise RuntimeError(
                    f"Falha ao consultar {url}: {error}"
                )

            wait = 2 ** (attempt + 1)
            print(f"Erro na consulta. Tentando novamente em {wait}s...")
            time.sleep(wait)


def validate_draw(data, expected_number):
    contest = int(data["numero"])

    if contest != expected_number:
        raise ValueError(
            f"Concurso inesperado: {contest}. Esperado: {expected_number}"
        )

    numbers = sorted(
        int(number) for number in data["listaDezenas"]
    )

    if len(numbers) != 15 or len(set(numbers)) != 15:
        raise ValueError(f"Dezenas inválidas no concurso {contest}")

    if any(number < 1 or number > 25 for number in numbers):
        raise ValueError(f"Número fora do intervalo no concurso {contest}")

    return {
        "contest": contest,
        "date": data["dataApuracao"],
        "numbers": numbers,
    }


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    print("Consultando último concurso da Lotofácil...")

    latest_data = fetch_json(BASE_URL)
    latest_number = int(latest_data["numero"])

    if OUTPUT.exists():
        with OUTPUT.open("r", encoding="utf-8") as file:
            database = json.load(file)

        draws = database["draws"]

        for index, draw in enumerate(draws, start=1):
            if int(draw["contest"]) != index:
                raise ValueError(
                    f"Histórico inconsistente no concurso {index}"
                )

        last_number = int(draws[-1]["contest"]) if draws else 0
    else:
        draws = []
        last_number = 0

    if last_number > latest_number:
        raise ValueError("A base local está à frente da API da CAIXA.")

    if last_number == latest_number:
        print("Histórico já está atualizado.")
        return

    print(
        f"Atualizando concursos {last_number + 1} até {latest_number}..."
    )

    for contest in range(last_number + 1, latest_number + 1):
        if contest == latest_number:
            data = latest_data
        else:
            data = fetch_json(f"{BASE_URL}/{contest}")

        draw = validate_draw(data, contest)
        draws.append(draw)

        if contest % 100 == 0:
            print(f"Processados: {contest}/{latest_number}")

        if contest < latest_number:
            time.sleep(1)

    database = {
        "source": "CAIXA",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "latestContest": latest_number,
        "draws": draws,
    }

    temporary = OUTPUT.with_suffix(".tmp")

    with temporary.open("w", encoding="utf-8") as file:
        json.dump(database, file, ensure_ascii=False)

    temporary.replace(OUTPUT)

    print(f"Histórico atualizado: {len(draws)} concursos.")
    print(f"Arquivo salvo em: {OUTPUT}")


if __name__ == "__main__":
    main()

