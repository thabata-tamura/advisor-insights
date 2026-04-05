import { AppView } from './view/AppView.js';
import { AppController } from './controller/AppController.js';

const view = new AppView();
const controller = new AppController();
controller.init();
