CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120),
  email VARCHAR(254) UNIQUE,
  password VARCHAR(100),
  role ENUM('siswa', 'guru', 'admin') DEFAULT 'siswa',
  verified BOOLEAN DEFAULT FALSE,
  failed INT DEFAULT 0,
  locked BIGINT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tokens (
  token CHAR(64) PRIMARY KEY,
  user_id INT,
  kind VARCHAR(12),
  expires BIGINT
);

CREATE TABLE IF NOT EXISTS materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner INT,
  topic VARCHAR(30),
  title VARCHAR(200),
  body TEXT,
  media TEXT,
  published BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS progress (
  user_id INT,
  material_id INT,
  section INT,
  done BOOLEAN,
  PRIMARY KEY(user_id, material_id)
);

CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner INT,
  topic VARCHAR(30),
  prompt TEXT,
  kind VARCHAR(12),
  options JSON,
  answer TEXT,
  explanation TEXT,
  tolerance DOUBLE
);

CREATE TABLE IF NOT EXISTS quizzes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner INT,
  title VARCHAR(200),
  seconds INT,
  attempts INT,
  passing INT,
  shuffle BOOLEAN,
  question_ids JSON
);

CREATE TABLE IF NOT EXISTS attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  quiz_id INT,
  started BIGINT,
  deadline BIGINT,
  snapshot JSON,
  answers JSON,
  score DOUBLE NULL,
  finished BIGINT NULL
);
