/** Command `pnpm db:seed`: loads the fictional dataset, if it is not there yet. */
import { connect, databaseUrl } from '../connection.ts'
import { generateDataset } from '../dataset/generate.ts'
import { loadDataset } from '../dataset/load.ts'

const owner = connect(databaseUrl('owner'), { maxConnections: 1 })
try {
  const dataset = generateDataset()
  const loaded = await loadDataset(owner, dataset)
  const orders = dataset.stores.reduce((sum, store) => sum + store.orders.length, 0)
  console.log(
    loaded
      ? `Loaded dataset ${dataset.version} with ${orders} orders`
      : `Dataset ${dataset.version} is already loaded`,
  )
} finally {
  await owner.destroy()
}
