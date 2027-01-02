import { useState, useCallback } from 'react';
import { createProject } from '../api';
import { creationFailure } from '../creation-failure';
import { CreateProjectInput, Project, UseCreateProjectResult } from '../types';

export const useCreateProject = (): UseCreateProjectResult => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createProjectMutation = useCallback(async (data: CreateProjectInput): Promise<Project | null> => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await createProject(data);
      
      if (response.success && response.data) {
        return response.data;
      } else {
        throw new Error(response.message || 'Failed to create project');
      }
    } catch (err) {
      const error = new Error(creationFailure(err), { cause: err });
      setError(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    createProject: createProjectMutation,
    isLoading,
    error
  };
}; 