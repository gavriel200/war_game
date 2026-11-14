import './lab.css';
import { LabApp } from './labApp';

const root = document.getElementById('lab');
if (!root) throw new Error('#lab container missing');
void new LabApp(root).start();
