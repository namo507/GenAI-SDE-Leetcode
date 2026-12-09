/** Research-track lessons for people analytics, social data science, public health and informatics roles. */
import type { ExtraWeek } from "../types";
import { epidemiology } from "./epidemiology";
import { surveyMeasurement } from "./survey-measurement";
import { peopleAnalytics } from "./people-analytics";
import { socialData } from "./social";
import { informatics } from "./informatics";

export const researchWeeks: ExtraWeek[] = [epidemiology, surveyMeasurement, peopleAnalytics, socialData, informatics];
