import type { Accent } from "../lib/accent";

export type SkillColor = Accent;

export interface SkillTag {
  label: string;
  color: SkillColor;
}

export interface SkillCategory {
  title: string;
  tags: SkillTag[];
}

export const skills: SkillCategory[] = [
  {
    title: "Leadership & Architecture",
    tags: [
      { label: "Technical Strategy", color: "violet" },
      { label: "Team Leadership", color: "violet" },
      { label: "Mentoring", color: "violet" },
      { label: "Scrum Master", color: "violet" },
      { label: "System Design", color: "violet" },
      { label: "Microservices", color: "violet" },
      { label: "Code Reviews", color: "violet" },
      { label: "Agile", color: "violet" },
    ],
  },
  {
    title: "Frontend",
    tags: [
      { label: "React", color: "cyan" },
      { label: "React Native", color: "cyan" },
      { label: "Next.js", color: "cyan" },
      { label: "TypeScript", color: "cyan" },
      { label: "JavaScript", color: "cyan" },
      { label: "Redux", color: "cyan" },
      { label: "Vite", color: "cyan" },
      { label: "Angular", color: "cyan" },
      { label: "Ionic", color: "cyan" },
      { label: "HTML5 / CSS3", color: "cyan" },
      { label: "SASS", color: "cyan" },
      { label: "GraphQL", color: "cyan" },
    ],
  },
  {
    title: "Backend",
    tags: [
      { label: "NestJS", color: "pink" },
      { label: "ExpressJS", color: "pink" },
      { label: "Django", color: "pink" },
      { label: "FastAPI", color: "pink" },
      { label: "Laravel", color: "pink" },
      { label: ".NET / .NET Core", color: "pink" },
      { label: "Python", color: "pink" },
      { label: "PHP", color: "pink" },
      { label: "Java", color: "pink" },
    ],
  },
  {
    title: "Testing & Quality",
    tags: [
      { label: "Jest", color: "gold" },
      { label: "Cypress", color: "gold" },
      { label: "RTL", color: "gold" },
      { label: "Karma", color: "gold" },
      { label: "Jasmine", color: "gold" },
      { label: "SonarQube", color: "gold" },
      { label: "TDD", color: "gold" },
    ],
  },
  {
    title: "DevOps & Infrastructure",
    tags: [
      { label: "Docker", color: "violet" },
      { label: "GitLab CI", color: "violet" },
      { label: "Jenkins", color: "violet" },
      { label: "Kafka", color: "violet" },
      { label: "ELK Stack", color: "violet" },
      { label: "Linux", color: "violet" },
      { label: "Git", color: "violet" },
    ],
  },
  {
    title: "IoT & Emerging",
    tags: [
      { label: "ESP8266", color: "cyan" },
      { label: "Atmel MCU", color: "cyan" },
      { label: "RFID", color: "cyan" },
      { label: "Xamarin", color: "pink" },
      { label: "Puppeteer", color: "violet" },
      { label: "Machine Learning", color: "gold" },
      { label: "VR / BCIs", color: "cyan" },
    ],
  },
  {
    title: "Databases & Tools",
    tags: [
      { label: "PostgreSQL", color: "violet" },
      { label: "MySQL", color: "violet" },
      { label: "REST APIs", color: "violet" },
      { label: "BFF Pattern", color: "violet" },
    ],
  },
];
