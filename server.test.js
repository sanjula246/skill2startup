const { generateBusinessIdeas, db } = require('./server');

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});

global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      choices: [
        {
          message: {
            content: `
              IDEA 1
              Name: Test Idea 1
              Description: A test idea
              Target: Testers
              Why: To test
              Cost: LKR 1000
              Steps: Write a test
              IDEA 2
              Name: Test Idea 2
              Description: Another test idea
              Target: Testers
              Why: To test more
              Cost: LKR 2000
              Steps: Write another test
              IDEA 3
              Name: Test Idea 3
              Description: Yet another test idea
              Target: Testers
              Why: To test even more
              Cost: LKR 3000
              Steps: Write even more tests
              IDEA 4
              Name: Test Idea 4
              Description: One more test idea
              Target: Testers
              Why: To test all the things
              Cost: LKR 4000
              Steps: Write all the tests
              IDEA 5
              Name: Test Idea 5
              Description: The final test idea
              Target: Testers
              Why: To finally stop testing
              Cost: LKR 5000
              Steps: Stop writing tests
            `,
          },
        },
      ],
    }),
  })
);

describe('Business Idea Generation', () => {
  afterAll(() => {
    db.close();
  });

  it('should generate unique IDs for business ideas across multiple calls', async () => {
    const fourPsData = {
      passion: 'Teaching and mentoring',
      pain: 'Finding good local food',
      profession: 'Software Engineer',
      pen: 'Writing technical articles'
    };

    const ideas1 = await generateBusinessIdeas(fourPsData, 5);
    const ideas2 = await generateBusinessIdeas(fourPsData, 5);

    const ids1 = ideas1.map(idea => idea.id);
    const ids2 = ideas2.map(idea => idea.id);

    const allIds = [...ids1, ...ids2];
    const uniqueIds = new Set(allIds);

    expect(uniqueIds.size).toBe(allIds.length);
  });
});
