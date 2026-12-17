# LIBRARY IMPORTS
import turtle

# GLOBAL VARIABLES
sideLength = 20
myTurtle = turtle.Turtle()

# MAIN PROGRAM

# change the pen colour to red
myTurtle.pencolor("red")

# three squares, each 20 longer than the last
for count in range(3):
    for side in range(4):
        myTurtle.forward(sideLength)
        myTurtle.right(90)
    sideLength = sideLength + 20

# this line keeps the turtle visible at the end of the program
turtle.done()
