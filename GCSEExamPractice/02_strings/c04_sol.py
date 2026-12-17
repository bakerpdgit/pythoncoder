# GLOBAL VARIABLES

line = ""

# MAIN PROGRAM

# receive input
line = input("Enter the text to analyse: ")

# remove the asterisks from either end
line = line.strip("*")

# keep replacing "ba" with "b" until there is none left
while line.find("ba") != -1:
    line = line.replace("ba", "b")

# output the updated variable contents
print(line)
