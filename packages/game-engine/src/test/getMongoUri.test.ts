import getMongoUri from '../configuration/getMongoUri'

describe('getMongoUri', () => {
  it('uses MONGO_URI when it is defined', () => {
    const uri = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/?retryWrites=true&w=majority'

    expect(getMongoUri({ MONGO_URI: uri, MONGO_USERNAME: 'other' })).toBe(uri)
  })

  it('builds the local docker-compose URI', () => {
    expect(
      getMongoUri({ MONGO_USERNAME: 'user', MONGO_PASSWORD: 'pass', MONGO_PORT: '27017' })
    ).toBe('mongodb://user:pass@mongo:27017/?authSource=admin')
  })

  it('uses MONGO_HOST and encodes the credentials', () => {
    expect(
      getMongoUri({ MONGO_USERNAME: 'us@r', MONGO_PASSWORD: 'p:ss/word', MONGO_HOST: 'localhost' })
    ).toBe('mongodb://us%40r:p%3Ass%2Fword@localhost:27017/?authSource=admin')
  })

  it('throws without MONGO_URI and credentials', () => {
    expect(() => getMongoUri({})).toThrow(
      'MONGO_URI or MONGO_USERNAME and MONGO_PASSWORD must be defined'
    )
  })
})
