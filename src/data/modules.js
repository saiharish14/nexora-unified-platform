export const modules = [
  {
    id: 'health-diagnosis',
    name: 'Health Diagnosis System',
    description:
      'A thoughtful space for exploring health insights and diagnostic tools.',
    category: 'Health & Agriculture',
    icon: 'health',
    url: 'https://health-diagnosis-system-5vx7.onrender.com/',
  },
  {
    id: 'crop-disease-prediction',
    name: 'Crop Disease Prediction System',
    description:
      'Support healthier crops with tools for identifying common plant diseases.',
    category: 'Health & Agriculture',
    icon: 'crop',
    url: 'https://crop-disease-prediction-1-gd9f.onrender.com/',
  },
  {
    id: 'smart-fuel-management',
    name: 'Smart Fuel Management System',
    description:
      'Bring fuel tracking and day-to-day operations into one clear view.',
    category: 'Operations',
    icon: 'fuel',
    url: 'https://smart-fuel.netlify.app/',
  },
  {
    id: 'house-visualization',
    name: '3D House Visualization System',
    description:
      'Explore home concepts and bring spatial ideas to life in 3D.',
    category: 'Design',
    icon: 'house',
    url: 'https://house-visualization.netlify.app/',
  },
  {
    id: 'foodie-zone',
    name: 'Foodie Zone',
    description:
      'Discover a more convenient way to explore food and dining options.',
    category: 'Community',
    icon: 'food',
    url: 'https://hungryhubresto.ccbp.tech/',
  },
  {
    id: 'student-manager',
    name: 'Student Manager Dashboard',
    description:
      'Keep student information and academic organization close at hand.',
    category: 'Education',
    icon: 'student',
    url: 'https://student-work-manager.netlify.app/',
  },
  {
    id: 'campus-lost-and-found',
    name: 'Campus Lost-and-Found Management System',
    description:
      'Help campus communities keep track of misplaced and found belongings.',
    category: 'Community',
    icon: 'lost',
  },
  {
    id: 'e-commerce-platform',
    name: 'E-Commerce Platform',
    description:
      'A streamlined foundation for browsing products and online shopping.',
    category: 'Commerce',
    icon: 'commerce',
    url: 'https://nexora-ecommerce-three.vercel.app/',
  },
  {
    id: 'nexora-portfolio-builder',
    name: 'Nexora Portfolio Builder',
    description:
      'Bring your work together in a polished portfolio that feels like you.',
    category: 'Design',
    icon: 'portfolio',
  },
]

export const underDevelopmentModuleIds = new Set([
  'campus-lost-and-found',
  'nexora-portfolio-builder',
])

export const categories = [
  'All Modules',
  ...new Set(modules.map((module) => module.category)),
]
