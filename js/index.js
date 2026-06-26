const quizOptionsForm = document.getElementById('quizOptions');
const playerNameInput = document.getElementById('playerName');
const categoryInput = document.getElementById('categoryMenu');
const difficultyOptions = document.getElementById('difficultyOptions');
const questionsNumber = document.getElementById('questionsNumber');
const startQuizBtn = document.getElementById('startQuiz');
const questionsContainer = document.getElementById('questionsContainer');

console.log('Quiz App Loaded');

let currentQuiz = null;

function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <p class="loading-text">Loading Questions...</p>
    </div>
  `;
}

function hideLoading() {
  const loading = document.querySelector('.loading-overlay');
  if(loading) loading.remove();
}

function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card">
      <div class="error-icon">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message">${message || 'Failed to load questions. Please try again.'}</p>
      <button class="btn-play retry-btn" id="retryBtn">
        <i class="fa-solid fa-rotate-right"></i> Try Again
      </button>
    </div>
  `;
  
  document.getElementById('retryBtn').addEventListener('click', resetToStart);
}

function validateForm() {
  const numParams = Number(questionsNumber.value);
  
  if (!questionsNumber.value) {
    return { isValid: false, error: 'Please enter the number of questions.' };
  }
  
  if (numParams < 1 || numParams > 50) {
    return { isValid: false, error: 'Number of questions must be between 1 and 50.' };
  }
  
  return { isValid: true, error: null };
}

function showFormError(message) {
  const existingError = document.querySelector('.form-error');
  if (existingError) existingError.remove();
  
  const errorDiv = document.createElement('div');
  errorDiv.className = 'form-error';
  errorDiv.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
  
  quizOptionsForm.insertBefore(errorDiv, startQuizBtn);
  
  setTimeout(() => {
    errorDiv.style.opacity = '0';
    setTimeout(() => errorDiv.remove(), 500);
  }, 3000);
}

function resetToStart() {
  questionsContainer.innerHTML = '';
  quizOptionsForm.classList.remove('hidden');
  currentQuiz = null;
}

startQuizBtn.addEventListener('click', async function startQuiz() {
  console.log('Start Quiz clicked');
  const validation = validateForm();
  
  if (!validation.isValid) {
    showFormError(validation.error);
    return;
  }
  
  const playerName = playerNameInput.value || 'Player';
  const category = categoryInput.value;
  const difficulty = difficultyOptions.value;
  const numberOfQuestions = questionsNumber.value;
  
  currentQuiz = new Quiz(category, difficulty, numberOfQuestions, playerName);
  
  quizOptionsForm.classList.add('hidden');
  showLoading();
  
  try {
    const questions = await currentQuiz.getQuestions();
    hideLoading();
    
    if (questions && questions.length > 0) {
      const firstQuestion = new Question(currentQuiz, questionsContainer, resetToStart);
      firstQuestion.displayQuestion();
    } else {
      showError('No questions found for these settings. Please try different options.');
    }
    
  } catch (error) {
    hideLoading();
    showError(error.message);
  }
});

questionsNumber.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    startQuiz();
  }
});

class Question {
  
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;
    
    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;
    
    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    
    this.wrongAnswers = this.questionData.incorrect_answers.map(ans => this.decodeHtml(ans));
    this.allAnswers = this.shuffleAnswers();
    
    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = 30; 
  }

  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.documentElement.textContent;
  }
  
  shuffleAnswers() {
    const array = [...this.wrongAnswers, this.correctAnswer];
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }
  
  displayQuestion() {
    const progress = this.getProgress();
    
    const answersHtml = this.allAnswers.map((answer, i) => `
      <button class="answer-btn" data-answer="${answer}">
        <span class="answer-key">${i + 1}</span>
        <span class="answer-text">${answer}</span>
      </button>
    `).join('');

    const html = `
      <div class="game-card question-card">
        
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${progress}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${this.category}</span>
          </div>
          <div class="stat-badge difficulty ${this.quiz.difficulty}">
            <i class="fa-solid fa-face-smile"></i>
            <span>${this.quiz.difficulty}</span>
          </div>
          <div class="stat-badge timer" id="timerBadge">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value" id="timerValue">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
        </div>

        <h2 class="question-text">${this.question}</h2>

        <div class="answers-grid">
          ${answersHtml}
        </div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-4 to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>
    `;

    this.container.innerHTML = html;
    this.addEventListeners();
    this.startTimer();
  }
  
  addEventListeners() {
    this.answerButtons = document.querySelectorAll('.answer-btn');
    this.answerButtons.forEach(btn => {
      btn.addEventListener('click', () => this.checkAnswer(btn));
    });

    this.handleKeyboard = (e) => {
      const key = e.key;
      if(['1', '2', '3', '4'].includes(key)) {
        const index = parseInt(key) - 1;
        if(this.answerButtons[index]) {
          this.checkAnswer(this.answerButtons[index]);
        }
      }
    };
    
    document.addEventListener('keydown', this.handleKeyboard);
  }
  
  removeEventListeners() {
    document.removeEventListener('keydown', this.handleKeyboard);
  }
  
  startTimer() {
    this.timerBadge = document.getElementById('timerBadge');
    this.timerValue = document.getElementById('timerValue');
    
    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      this.timerValue.textContent = this.timeRemaining;
      
      if (this.timeRemaining <= 10) {
        this.timerBadge.classList.add('warning');
      }
      
      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }
  
  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
  }
  
  handleTimeUp() {
    this.answered = true;
    this.removeEventListeners();
    this.highlightCorrectAnswer();
    
    const timeUpMsg = document.createElement('div');
    timeUpMsg.className = 'time-up-message';
    timeUpMsg.innerHTML = '<i class="fa-solid fa-clock"></i> TIME\'S UP!';
    
    const grid = this.container.querySelector('.answers-grid');
    grid.insertAdjacentElement('afterend', timeUpMsg);
    
    this.animateQuestion(2000);
  }
  
  checkAnswer(choiceElement) {
    if (this.answered) return;
    
    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();
    
    const selectedAnswer = choiceElement.getAttribute('data-answer');
    const isCorrect = selectedAnswer === this.correctAnswer;
    
    this.answerButtons.forEach(btn => btn.classList.add('disabled'));
    
    choiceElement.classList.remove('disabled');

    if (isCorrect) {
      choiceElement.classList.add('correct');
      this.quiz.incrementScore();
    } else {
      choiceElement.classList.add('wrong');
      this.highlightCorrectAnswer();
    }
    
    this.animateQuestion(1000);
  }
  
  highlightCorrectAnswer() {
    this.answerButtons.forEach(btn => {
      if (btn.getAttribute('data-answer') === this.correctAnswer) {
        btn.classList.add('correct-reveal');
        btn.classList.remove('disabled');
      }
    });
  }
  
  getNextQuestion() {
    if (this.quiz.nextQuestion()) {
      const newQuestion = new Question(this.quiz, this.container, this.onQuizEnd);
      newQuestion.displayQuestion();
    } else {
      this.container.innerHTML = this.quiz.endQuiz();
    }
  }
  
  animateQuestion(duration = 1000) {
    setTimeout(() => {
      const card = this.container.querySelector('.question-card');
      if (card) {
        card.classList.add('exit');
        
        setTimeout(() => {
          this.getNextQuestion();
        }, duration);
      } else {
        this.getNextQuestion();
      }
    }, 1500);
  }
}

class Quiz {
  
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = numberOfQuestions;
    this.playerName = playerName;
    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }
  
  async getQuestions() {
    const url = this.buildApiUrl();
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }

    const data = await response.json();
    
    if (data.response_code === 0) {
      this.questions = data.results;
      return this.questions;
    } else {
      throw new Error('Failed to load questions from API');
    }
  }
  
  buildApiUrl() {
    const baseUrl = 'https://opentdb.com/api.php';
    const params = new URLSearchParams({
      amount: this.numberOfQuestions,
      difficulty: this.difficulty
    });
    
    if (this.category) {
      params.append('category', this.category);
    }
    
    return `${baseUrl}?${params.toString()}`;
  }
  
  incrementScore() {
    this.score++;
  }
  
  getCurrentQuestion() {
    if (this.currentQuestionIndex >= 0 && this.currentQuestionIndex < this.questions.length) {
      return this.questions[this.currentQuestionIndex];
    }
    return null;
  }
  
  nextQuestion() {
    this.currentQuestionIndex++;
    return this.currentQuestionIndex < this.questions.length;
  }
  
  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }
  
  getScorePercentage() {
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }
  
  saveHighScore() {
    const highScores = this.getHighScores();
    const newScore = {
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toLocaleDateString()
    };
    
    highScores.push(newScore);
    highScores.sort((a, b) => b.percentage - a.percentage);
    const topScores = highScores.slice(0, 10);
    
    localStorage.setItem('quizHighScores', JSON.stringify(topScores));
  }
  
  getHighScores() {
    try {
      const storedScores = localStorage.getItem('quizHighScores');
      if (storedScores) {
        return JSON.parse(storedScores);
      }
      return [];
    } catch (error) {
      console.error('Error reading high scores:', error);
      return [];
    }
  }
  
  isHighScore() {
    const highScores = this.getHighScores();
    if (highScores.length < 10) {
      return true;
    }
    const lowestScore = highScores[highScores.length - 1];
    return this.getScorePercentage() > lowestScore.percentage;
  }
  
  endQuiz() {
    const percentage = this.getScorePercentage();
    const isNewRecord = this.isHighScore();
    
    if (isNewRecord) {
      this.saveHighScore();
    }
    
    const highScores = this.getHighScores();
    
    const highScoresHtml = highScores.map((score, index) => {
      let rankClass = '';
      if (index === 0) rankClass = 'gold';
      else if (index === 1) rankClass = 'silver';
      else if (index === 2) rankClass = 'bronze';
      
      return `
        <li class="leaderboard-item ${rankClass}">
          <span class="leaderboard-rank">#${index + 1}</span>
          <span class="leaderboard-name">${score.name}</span>
          <span class="leaderboard-score">${score.percentage}%</span>
        </li>
      `;
    }).join('');

    return `
      <div class="game-card results-card">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>
        
        ${isNewRecord ? `
        <div class="new-record-badge">
          <i class="fa-solid fa-star"></i> New High Score!
        </div>
        ` : ''}
        
        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">
            ${highScoresHtml}
          </ul>
        </div>
        
        <div class="action-buttons">
          <button class="btn-restart" onclick="location.reload()">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>
    `;
  }
  
}