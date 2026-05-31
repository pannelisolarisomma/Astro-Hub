import { Router, type IRouter } from "express";
import healthRouter from "./health";
import connectionRouter from "./connection";
import devicesRouter from "./devices";
import cameraRouter from "./camera";
import cameraImageRouter from "./cameraImage";
import mountRouter from "./mount";
import focuserRouter from "./focuser";
import filterwheelRouter from "./filterwheel";
import guidingRouter from "./guiding";
import sequenceRouter from "./sequence";
import targetsRouter from "./targets";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(connectionRouter);
router.use(devicesRouter);
router.use(cameraRouter);
router.use(cameraImageRouter);
router.use(mountRouter);
router.use(focuserRouter);
router.use(filterwheelRouter);
router.use(guidingRouter);
router.use(sequenceRouter);
router.use(targetsRouter);
router.use(settingsRouter);

export default router;
