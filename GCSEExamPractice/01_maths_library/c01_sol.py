# Math Library Functions
import math

# ------------------------------------------
# Global variables
# ------------------------------------------
number = 0
root = 0.0
below = 0
above = 0

# ------------------------------------------
# Main program
# ------------------------------------------

# Input
number = int(input("Enter number: "))

# Processing
root = math.sqrt(number)
below = math.floor(root)
above = math.ceil(root)

# Output
print("The square root of {} is between {} and {}.".format(number, below, above))
