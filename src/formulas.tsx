import { Printer } from 'lucide-react'
const sections = [
  [
    'Classification metrics',
    'TP and TN are correct positives and negatives. FP means a false alarm and FN a miss. N counts all predictions. P is precision and R is recall.',
    'Accuracy = (TP + TN) / N\nP = TP / (TP + FP)\nR = TP / (TP + FN)\nF1 = 2PR / (P + R)',
    'TP = 6, TN = 2, FP = 2, FN = 4 gives 8/14 accuracy, P = ¾, R = ⅗ and F1 = ⅔.',
  ],
  [
    'Regression metrics',
    'y is observed, ŷ predicted, ȳ the target mean and n the sample count. Sum over all examples.',
    'e = y − ŷ\nMAE = Σ|e| / n    ·    MSE = Σe² / n\nRMSE = √MSE\nR² = 1 − Σe² / Σ(y − ȳ)²',
    'For y = [2, 6] and ŷ = [3, 5], errors are −1 and 1. MAE, MSE and RMSE are 1. R² = 1 − 2/8 = 0.75.',
  ],
  [
    'Scaling and z-scores',
    'For value x, use the training minimum m, maximum M, mean μ and standard deviation σ.',
    'Min-max = (x − m) / (M − m)\nz = (x − μ) / σ',
    'For x = 8, m = 2, M = 10, μ = 6 and σ = 2, min-max gives 0.75 and z = 1.',
  ],
  [
    'Euclidean distance',
    'For two points x and y, sum over matching coordinates i.',
    'd(x, y) = √[Σᵢ (xᵢ − yᵢ)²]',
    'Between (1, 2) and (4, 6), the distance is √(3² + 4²) = 5.',
  ],
  [
    'Association rules',
    'N is the number of baskets. n(A) counts those with A and n(AB) counts those with both A and B.',
    'Support(AB) = n(AB) / N\nConfidence(A → B) = n(AB) / n(A)\nLift = confidence / [n(B) / N]',
    'Of 20 baskets, 8 have A, 5 have B and 4 have both. Support = 0.2, confidence = 0.5 and lift = 2.',
  ],
  [
    'Silhouette',
    'a is mean distance to other members of the same cluster. b is the smallest mean distance to a different cluster.',
    's = (b − a) / max(a, b)',
    'If a = 3 and b = 6, s = 3/6 = 0.5. Near zero suggests a boundary, negative suggests another cluster may fit better.',
  ],
  [
    'PCA explained variance',
    'λᵢ is the variance along component i. The denominator includes every component.',
    'Ratio for i = λᵢ / Σⱼ λⱼ\nRetained share = sum of retained ratios',
    'With variances 4, 3, 1, the first ratio is 4/8. Keeping two components retains 7/8 = 87.5%.',
  ],
]
export function Formulas() {
  return (
    <>
      <div className="between">
        <h1>Formula sheet</h1>
        <button className="primary" onClick={() => window.print()}>
          <Printer /> Print
        </button>
      </div>
      <p className="sub">AI/ML · 24CSE0301 · Use nonzero denominators in these formulas.</p>
      <div className="formulas">
        {sections.map(([title, desc, math, example]) => (
          <section className="panel pad" key={title}>
            <h2>{title}</h2>
            <p>{desc}</p>
            <div className="math">{math}</div>
            <p>{example}</p>
          </section>
        ))}
      </div>
    </>
  )
}
