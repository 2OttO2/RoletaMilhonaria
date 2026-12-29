
import json
import urllib.request
from pathlib import Path
from datetime import datetime, timezone

SOURCE_URL = (
    "https://raw.githubusercontent.com/"
    "rjaugusto/lotofacil-dados/main/historico.json"
)

OUTPUT = Path("public/data/lotofacil.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 RoletaMilhonaria/1.0",
    "Accept": "application/json",
}


def main():
    print("Consultando histórico da Lotofácil...")

    request = urllib.request.Request(
        SOURCE_URL,
        headers=HEADERS
    )

    with urllib.request.urlopen(request, timeout=60) as response:
        source = json.loads(response.read().decode("utf-8"))

    draws = []

    for item in source["historico"]:
        contest = int(item["numero"])
        numbers = sorted(int(n) for n in item["dezenas"])

        if len(numbers) != 15 or len(set(numbers)) != 15:
            raise ValueError(f"Concurso inválido: {contest}")

        if any(n < 1 or n > 25 for n in numbers):
            raise ValueError(f"Dezena inválida no concurso {contest}")

        draws.append({
            "contest": contest,
            "date": item["dataApuracao"],
            "numbers": numbers,
        })

    draws.sort(key=lambda draw: draw["contest"])

    for index, draw in enumerate(draws, start=1):
        if draw["contest"] != index:
            raise ValueError(f"Falha na sequência do concurso {index}")

    database = {
        "source": "CAIXA (via lotofacil-dados)",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "latestContest": draws[-1]["contest"],
        "draws": draws,
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    temporary = OUTPUT.with_suffix(".tmp")

    with temporary.open("w", encoding="utf-8") as file:
        json.dump(database, file, ensure_ascii=False)

    temporary.replace(OUTPUT)

    print(f"Histórico atualizado: {len(draws)} concursos.")
    print(f"Último concurso: {draws[-1]['contest']}")
    print(f"Arquivo salvo em: {OUTPUT}")


if __name__ == "__main__":
    main()

