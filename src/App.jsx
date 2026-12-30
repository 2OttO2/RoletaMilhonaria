
import { useEffect, useMemo, useState } from 'react'
import './App.css'

function randomFloat() {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] / 4294967296
}

function weightedShuffle(statistics) {
  const pool = statistics.map((item) => ({
    number: item.number,
    weight: item.score,
  }))

  const selected = []

  while (selected.length < 15 && pool.length > 0) {
    const totalWeight = pool.reduce(
      (sum, item) => sum + item.weight,
      0
    )

    let target = randomFloat() * totalWeight
    let selectedIndex = pool.length - 1

    for (let i = 0; i < pool.length; i++) {
      target -= pool[i].weight

      if (target < 0) {
        selectedIndex = i
        break
      }
    }

    selected.push(pool[selectedIndex].number)
    pool.splice(selectedIndex, 1)
  }

  return selected.sort((a, b) => a - b)
}

function normalize(value, average) {
  return average > 0 ? value / average : 1
}

function App() {
  const [history, setHistory] = useState(null)
  const [numbers, setNumbers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadHistory() {
      try {
        const response = await fetch('./data/lotofacil.json')

        if (!response.ok) {
          throw new Error('Não foi possível carregar o histórico.')
        }

        const data = await response.json()

        if (!Array.isArray(data.draws) || data.draws.length === 0) {
          throw new Error('O histórico está vazio ou inválido.')
        }

        if (active) {
          setHistory(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(err.message)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadHistory()

    return () => {
      active = false
    }
  }, [])

  const analysis = useMemo(() => {
    if (!history?.draws?.length) return null

    const draws = history.draws.slice(-100)

    const statistics = Array.from(
      { length: 25 },
      (_, index) => {
        const number = index + 1

        const frequency100 = draws.filter(
          (draw) => draw.numbers.includes(number)
        ).length

        let delay = 0

        for (let i = draws.length - 1; i >= 0; i--) {
          if (draws[i].numbers.includes(number)) {
            break
          }

          delay++
        }

        return {
          number,
          frequency100,
          delay,
        }
      }
    )

    const averageFrequency =
      statistics.reduce(
        (sum, item) => sum + item.frequency100,
        0
      ) / 25

    const averageDelay =
      statistics.reduce(
        (sum, item) => sum + item.delay,
        0
      ) / 25

    const weightedStatistics = statistics.map((item) => {
      const frequencyScore = normalize(
        item.frequency100,
        averageFrequency
      )

      const delayScore = normalize(
        item.delay,
        averageDelay
      )

      // Frequência nos últimos 100 concursos: 80%
      // Atraso nos últimos 100 concursos: 20%

      const score =
        frequencyScore * 0.80 +
        delayScore * 0.20

      return {
        ...item,
        score,
      }
    })

    return {
      statistics: weightedStatistics,

      latestDraw: draws[draws.length - 1],

      totalDraws: draws.length,

      hotNumbers: [...weightedStatistics]
        .sort((a, b) => b.frequency100 - a.frequency100)
        .slice(0, 5),

      overdueNumbers: [...weightedStatistics]
        .sort((a, b) => b.delay - a.delay)
        .slice(0, 5),

      frequencyRanking: [...weightedStatistics]
        .sort((a, b) => a.number - b.number),
    }
  }, [history])

  function generateNumbers() {
    if (!analysis) return

    const generated = weightedShuffle(analysis.statistics)
    setNumbers(generated)
  }

  return (
    <main>
      <h1>Roleta Milhonária</h1>

      {loading && <p>Carregando histórico da Lotofácil...</p>}

      {error && (
        <div className="error">
          {error}
        </div>
      )}

      {analysis && (
        <>
          <section className="history">
            <h2>Histórico oficial</h2>

            <p>
              Concursos analisados: <strong>{analysis.totalDraws}</strong>
            </p>

            <p>
              Último concurso: <strong>{analysis.latestDraw.contest}</strong>
            </p>

            <p>
              Data: <strong>{analysis.latestDraw.date}</strong>
            </p>
          </section>

          <button onClick={generateNumbers}>
            Gerar números da sorte
          </button>

          <div className="numbers">
            {numbers.map((number) => (
              <span key={number}>
                {String(number).padStart(2, '0')}
              </span>
            ))}
          </div>

          <section className="statistics">

            <div className="stat-card">
              <h2>Mais frequentes</h2>

              <p>Últimos 100 concursos</p>

              <div className="ranking">
                {analysis.hotNumbers.map((item) => (
                  <span key={item.number}>
                    {String(item.number).padStart(2, '0')}
                    <small>{item.frequency100} vezes</small>
                  </span>
                ))}
              </div>
            </div>

            <div className="stat-card">
              <h2>Mais atrasados</h2>

              <p>Concursos sem aparecer (últimos 100)</p>

              <div className="ranking">
                {analysis.overdueNumbers.map((item) => (
                  <span key={item.number}>
                    {String(item.number).padStart(2, '0')}
                    <small>
                      {item.delay >= 100
                        ? '100+ concursos'
                        : `${item.delay} concursos`}
                    </small>
                  </span>
                ))}
              </div>
            </div>

          </section>

          <section className="stat-card all-frequency">
            <h2>Frequência dos números</h2>

            <p>
              Quantidade de aparições nos últimos 100 concursos
            </p>

            <div className="ranking">
              {analysis.frequencyRanking.map((item) => (
                <span key={item.number}>
                  {String(item.number).padStart(2, '0')}
                  <small>{item.frequency100} vezes</small>
                </span>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  )
}

export default App

