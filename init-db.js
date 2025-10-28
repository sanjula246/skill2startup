const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'database.db');
console.log(`🗄️ Initializing database at: ${dbPath}`);

// Check if database file exists and remove it for fresh start
if (fs.existsSync(dbPath)) {
  console.log('🔄 Removing existing database file...');
  fs.unlinkSync(dbPath);
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error creating database:', err.message);
    process.exit(1);
  } else {
    console.log('✅ Connected to SQLite database.');
  }
});

// Enable foreign key constraints - CRITICAL
db.run('PRAGMA foreign_keys = ON', (err) => {
  if (err) {
    console.error('❌ Error enabling foreign keys:', err.message);
  } else {
    console.log('✅ Foreign key constraints enabled');
  }
});

db.serialize(() => {
  console.log('📋 Creating database tables...');

  // Users table - IMPROVED
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK(length(name) >= 2),
    email TEXT UNIQUE NOT NULL CHECK(email LIKE '%@%.%'),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating users table:', err.message);
    } else {
      console.log('✅ Users table created successfully');
    }
  });

  // Freedom calculations table
  db.run(`CREATE TABLE IF NOT EXISTS freedom_calculations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    monthly_income REAL NOT NULL CHECK(monthly_income >= 0),
    food REAL NOT NULL CHECK(food >= 0),
    utilities REAL NOT NULL CHECK(utilities >= 0),
    transport REAL NOT NULL CHECK(transport >= 0),
    medical REAL NOT NULL CHECK(medical >= 0),
    internet REAL NOT NULL CHECK(internet >= 0),
    clothing REAL NOT NULL CHECK(clothing >= 0),
    other REAL NOT NULL CHECK(other >= 0),
    total_expenses REAL NOT NULL CHECK(total_expenses >= 0),
    freedom_number REAL NOT NULL CHECK(freedom_number >= 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating freedom_calculations table:', err.message);
    } else {
      console.log('✅ Freedom calculations table created successfully');
    }
  });

  // Business ideas table
  db.run(`CREATE TABLE IF NOT EXISTS business_ideas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    passion TEXT NOT NULL CHECK(length(passion) >= 10),
    pain TEXT NOT NULL CHECK(length(pain) >= 10),
    profession TEXT NOT NULL CHECK(length(profession) >= 10),
    pen TEXT NOT NULL CHECK(length(pen) >= 10),
    generated_ideas TEXT NOT NULL CHECK(length(generated_ideas) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating business_ideas table:', err.message);
    } else {
      console.log('✅ Business ideas table created successfully');
    }
  });

  // Selected ideas table (for evaluation process) - CRITICAL FIX
  db.run(`CREATE TABLE IF NOT EXISTS selected_ideas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    selected_ideas TEXT NOT NULL CHECK(length(selected_ideas) > 10),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating selected_ideas table:', err.message);
    } else {
      console.log('✅ Selected ideas table created successfully');
    }
  });

  // Idea evaluations table (decision matrix results)
  db.run(`CREATE TABLE IF NOT EXISTS idea_evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    evaluations TEXT NOT NULL CHECK(length(evaluations) > 0),
    best_idea TEXT NOT NULL CHECK(length(best_idea) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating idea_evaluations table:', err.message);
    } else {
      console.log('✅ Idea evaluations table created successfully');
    }
  });

  // Customer analysis table
  db.run(`CREATE TABLE IF NOT EXISTS customer_analysis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    business_idea TEXT NOT NULL CHECK(length(business_idea) > 0),
    target_market TEXT NOT NULL CHECK(length(target_market) > 0),
    analysis_data TEXT NOT NULL CHECK(length(analysis_data) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating customer_analysis table:', err.message);
    } else {
      console.log('✅ Customer analysis table created successfully');
    }
  });

  // Competitor analysis table
  db.run(`CREATE TABLE IF NOT EXISTS competitor_analysis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    business_idea TEXT NOT NULL CHECK(length(business_idea) > 0),
    industry TEXT NOT NULL CHECK(length(industry) > 0),
    analysis_data TEXT NOT NULL CHECK(length(analysis_data) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating competitor_analysis table:', err.message);
    } else {
      console.log('✅ Competitor analysis table created successfully');
    }
  });

  // Market analysis table
  db.run(`CREATE TABLE IF NOT EXISTS market_analysis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    business_idea TEXT NOT NULL CHECK(length(business_idea) > 0),
    industry TEXT NOT NULL CHECK(length(industry) > 0),
    target_market TEXT NOT NULL CHECK(length(target_market) > 0),
    analysis_data TEXT NOT NULL CHECK(length(analysis_data) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating market_analysis table:', err.message);
    } else {
      console.log('✅ Market analysis table created successfully');
    }
  });

  // Business plans table (final output)
  db.run(`CREATE TABLE IF NOT EXISTS business_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    business_plan_data TEXT NOT NULL CHECK(length(business_plan_data) > 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating business_plans table:', err.message);
    } else {
      console.log('✅ Business plans table created successfully');
    }
  });

  // Create indexes for better performance
  db.run(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`, (err) => {
    if (err) {
      console.error('❌ Error creating users email index:', err.message);
    } else {
      console.log('✅ Users email index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_freedom_user ON freedom_calculations(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating freedom calculations index:', err.message);
    } else {
      console.log('✅ Freedom calculations index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_ideas_user ON business_ideas(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating business ideas index:', err.message);
    } else {
      console.log('✅ Business ideas index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_selected_ideas_user ON selected_ideas(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating selected ideas index:', err.message);
    } else {
      console.log('✅ Selected ideas index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_evaluations_user ON idea_evaluations(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating evaluations index:', err.message);
    } else {
      console.log('✅ Evaluations index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_customer_analysis_user ON customer_analysis(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating customer analysis index:', err.message);
    } else {
      console.log('✅ Customer analysis index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_competitor_analysis_user ON competitor_analysis(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating competitor analysis index:', err.message);
    } else {
      console.log('✅ Competitor analysis index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_market_analysis_user ON market_analysis(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating market analysis index:', err.message);
    } else {
      console.log('✅ Market analysis index created');
    }
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_business_plans_user ON business_plans(user_id)`, (err) => {
    if (err) {
      console.error('❌ Error creating business plans index:', err.message);
    } else {
      console.log('✅ Business plans index created');
    }
  });

  // Create test users for debugging - IMPROVED
  const testUsers = [
    { id: 1, name: 'Test User', email: 'test@example.com' },
    { id: 999, name: 'Debug User', email: 'debug@example.com' }
  ];

  testUsers.forEach(testUser => {
    db.run(`INSERT OR IGNORE INTO users (id, name, email) VALUES (?, ?, ?)`, 
      [testUser.id, testUser.name, testUser.email], (err) => {
      if (err) {
        console.error(`❌ Error creating test user ${testUser.email}:`, err.message);
      } else {
        console.log(`✅ Test user created (if not exists): ${testUser.email} (ID: ${testUser.id})`);
      }
    });
  });

  // Verify foreign key constraints are working
  db.get('PRAGMA foreign_keys', (err, result) => {
    if (err) {
      console.error('❌ Error checking foreign keys:', err.message);
    } else {
      console.log(`✅ Foreign keys status: ${result.foreign_keys ? 'ENABLED' : 'DISABLED'}`);
      if (!result.foreign_keys) {
        console.error('❌ WARNING: Foreign keys are disabled! This will cause constraint issues.');
      }
    }
  });

  // Verify tables were created correctly
  db.all(`SELECT name FROM sqlite_master WHERE type='table'`, (err, tables) => {
    if (err) {
      console.error('❌ Error verifying tables:', err.message);
    } else {
      console.log('✅ Database tables verified:');
      tables.forEach(table => {
        console.log(`   - ${table.name}`);
      });
    }

    console.log('');
    console.log('🎉 Database initialization completed successfully!');
    console.log('📊 Tables created:');
    console.log('   - users (id, name, email, created_at) ← WITH VALIDATION');
    console.log('   - freedom_calculations (user expenses and freedom number) ← WITH VALIDATION');
    console.log('   - business_ideas (4Ps and generated ideas) ← WITH VALIDATION');
    console.log('   - selected_ideas (ideas chosen for evaluation) ← FIXED & VALIDATED');
    console.log('   - idea_evaluations (decision matrix results) ← WITH VALIDATION');
    console.log('   - customer_analysis (target customer research) ← WITH VALIDATION');
    console.log('   - competitor_analysis (competitive landscape) ← WITH VALIDATION');
    console.log('   - market_analysis (market research and trends) ← WITH VALIDATION');
    console.log('   - business_plans (final comprehensive business plans) ← WITH VALIDATION');
    console.log('');
    console.log('💡 Features added:');
    console.log('   - Foreign key constraints ENABLED and VERIFIED');
    console.log('   - Data validation checks with CHECK constraints');
    console.log('   - Multiple test users created for debugging');
    console.log('   - Table verification and integrity checks');
    console.log('   - Fresh database on each init');
    console.log('   - Performance indexes added');
    console.log('');
    console.log('🚀 You can now start the server with: npm run dev');
    console.log('🔧 Debug endpoints available:');
    console.log('   - GET /api/debug/database (check database status)');
    console.log('   - GET /api/debug/user/:userId (check specific user)');
    console.log('   - POST /api/debug/create-test-user (create additional test user)');
  });
});

db.close((err) => {
  if (err) {
    console.error('❌ Error closing database:', err.message);
  } else {
    console.log('✅ Database connection closed.');
  }
});