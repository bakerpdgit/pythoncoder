# GLOBAL VARIABLES

line = ""
position = 0
message = ""

# MAIN PROGRAM

# receive input
line = input("Enter the text to analyse: ")

# find the first # and take the three characters after it
position = line.find("#")
if position == -1:
    message = "NOT PRESENT"
elif len(line) - position - 1 < 3:
    message = "TOO FEW"
else:
    message = line[position + 1:position + 4]

# output
print(message)
