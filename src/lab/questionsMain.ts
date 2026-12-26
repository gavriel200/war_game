/** Entry of the Questions page (questions.html). */
import './questions.css';
import { QuestionsApp } from './questionsApp';

const root = document.getElementById('questions');
if (root) void new QuestionsApp(root).load();
