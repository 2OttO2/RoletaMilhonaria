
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

    const draws = history.draws
    const recent50 = draws.slice(-50)
    const recent100 = draws.slice(-100)

    const statistics = Array.from(
      { length: 25 },
      (_, index) => {
        const number = index + 1

        const frequencyAll = draws.filter(
          (draw) => draw.numbers.includes(number)
        ).length

        const frequency50 = recent50.filter(
          (draw) => draw.numbers.includes(number)
        ).length

        const frequency100 = recent100.filter(
          (draw) => draw.numbers.includes(number)
        ).length

        let delay = 0

        for (let i = draws.length - 1; i >= 0; i--) {
          if (draws[i].numbers.includes(number)) break
          delay++
        }

        return {
          number,
          frequencyAll,
          frequency50,
          frequency100,
          delay,
        }
      }
    )

    const averageAll =
      statistics.reduce((sum, item) => sum + item.frequencyAll, 0) / 25

    const average50 =
      statistics.reduce((sum, item) => sum + item.frequency50, 0) / 25

    const averageDelay =
      statistics.reduce((sum, item) => sum + item.delay, 0) / 25

    const weightedStatistics = statistics.map((item) => {
      const allScore = normalize(item.frequencyAll, averageAll)
      const recentScore = normalize(item.frequency50, average50)
      const delayScore = normalize(item.delay, averageDelay)

      // Frequência histórica: 30%
      // Frequência recente: 50%
      // Atraso: 20%
      const score =
        allScore * 0.30 +
        recentScore * 0.50 +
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
        .sort((a, b) => b.frequency50 - a.frequency50)
        .slice(0, 5),
      overdueNumbers: [...weightedStatistics]
        .sort((a, b) => b.delay - a.delay)
        .slice(0, 5),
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

              <p>Últimos 50 concursos</p>

              <div className="ranking">
                {analysis.hotNumbers.map((item) => (
                  <span key={item.number}>
                    {String(item.number).padStart(2, '0')}
                    <small>{item.frequency50} vezes</small>
                  </span>
                ))}
              </div>
            </div>

            <div className="stat-card">
              <h2>Mais atrasados</h2>

              <p>Concursos sem aparecer</p>

              <div className="ranking">
                {analysis.overdueNumbers.map((item) => (
                  <span key={item.number}>
                    {String(item.number).padStart(2, '0')}
                    <small>{item.delay} concursos</small>
                  </span>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </main>
  )
}

export default App

