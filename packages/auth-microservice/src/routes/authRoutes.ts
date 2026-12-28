import healthRoute from '../routes/healthRoute'
import userRoutes from '../routes/userRoutes'

const authRoutes = [healthRoute, ...userRoutes]

export default authRoutes
